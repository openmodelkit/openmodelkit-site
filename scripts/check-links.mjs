// After the build: every internal link and anchor must land, and every link
// to a repository file on GitHub must name a file that exists in the repository.
// Exits 1 on the first build with a broken link.

import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
import { SOURCE_DIR as repo } from '../source.mjs';
const GITHUB = 'https://github.com/openmodelkit/openmodelkit/';

const pages = new Map(); // route -> { ids, hrefs }
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) walk(file);
    else if (name.endsWith('.html')) {
      const html = fs.readFileSync(file, 'utf8');
      const rel = path.relative(dist, file).replace(/\\/g, '/').replace(/\.html$/, '');
      const route = rel === 'index' ? '/' : `/${rel}`;
      const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
      const hrefs = [...html.matchAll(/\shref="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
      pages.set(route, { ids, hrefs });
    }
  }
}
walk(dist);

const errors = [];
let checked = 0;
for (const [route, { hrefs }] of pages) {
  for (const href of hrefs) {
    checked += 1;
    if (href.startsWith('#') || href.startsWith('/')) {
      const [p, hash] = href.split('#');
      const target = p === '' ? route : p;
      if (/\.[a-z0-9]+$/i.test(target)) {
        if (!fs.existsSync(path.join(dist, target))) errors.push(`${route}: ${href} (no such file)`);
        continue;
      }
      const page = pages.get(target);
      if (!page) errors.push(`${route}: ${href} (no such page)`);
      else if (hash && !page.ids.has(decodeURIComponent(hash))) errors.push(`${route}: ${href} (no such anchor)`);
    } else if (href.startsWith(GITHUB + 'blob/main/') || href.startsWith(GITHUB + 'tree/main/')) {
      const file = href.slice(GITHUB.length).replace(/^(blob|tree)\/main\//, '').split('#')[0];
      if (!fs.existsSync(path.join(repo, file))) errors.push(`${route}: ${href} (not in the repository)`);
    } else if (!/^https?:\/\//.test(href) && !href.startsWith('mailto:')) {
      errors.push(`${route}: ${href} (relative link left in the output)`);
    }
  }
}

// No source maps, dotfiles or local paths in the output.
function scan(dir) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (name.startsWith('.')) errors.push(`dotfile in output: ${path.relative(dist, file)}`);
    if (fs.statSync(file).isDirectory()) scan(file);
    else {
      if (name.endsWith('.map')) errors.push(`source map in output: ${path.relative(dist, file)}`);
      if (/\.(html|js|css|xml|txt)$/.test(name) && fs.readFileSync(file, 'utf8').includes('/Users/'))
        errors.push(`local path in output: ${path.relative(dist, file)}`);
    }
  }
}
scan(dist);

if (errors.length) {
  console.error(`Broken links or unsafe output (${errors.length}):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`Links: ${checked} checked on ${pages.size} pages, none broken. Output clean.`);
