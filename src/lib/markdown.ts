// Renders a repository markdown document to HTML for the site.
//
// The text is never changed: the pipeline only rewrites links between
// documents into site routes, gives headings GitHub's slugs, highlights code,
// and, for the home page, arranges the README into the mockup's layout.

import fs from 'node:fs';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import rehypeShiki from '@shikijs/rehype';
import { createCssVariablesTheme } from 'shiki';
import { toString } from 'hast-util-to-string';
import { visit, SKIP } from 'unist-util-visit';
import type { Root, Element, ElementContent, RootContent } from 'hast';
import { GITHUB, routeFor } from './routes';

import { SOURCE_DIR } from '../../source.mjs';

/** The Open Model Kit checkout the documents are read from. */
export const REPO_ROOT = SOURCE_DIR;

const codeTheme = createCssVariablesTheme({
  name: 'omk',
  variablePrefix: '--shiki-',
  fontStyle: true,
});

export interface Heading {
  depth: number;
  id: string;
  text: string;
}

export interface RenderedDoc {
  /** The document's h1, as plain text. */
  title: string;
  html: string;
  headings: Heading[];
}

const el = (
  tagName: string,
  properties: Element['properties'] = {},
  children: ElementContent[] = [],
): Element => ({ type: 'element', tagName, properties, children });

const isEl = (n: unknown, tag?: string): n is Element =>
  !!n && (n as Element).type === 'element' && (!tag || (n as Element).tagName === tag);

/** Relative links between documents become routes; other repository files go to GitHub. */
function rewriteLinks(sourcePath: string) {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'a' || typeof node.properties.href !== 'string') return;
      const href = node.properties.href;
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('//')) return;

      const [target, hash] = href.split('#');
      const repoPath = path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath), target));
      if (repoPath.startsWith('..')) throw new Error(`${sourcePath}: link outside the repository: ${href}`);

      const fragment = hash ? `#${hash}` : '';
      const route = routeFor(repoPath);
      if (route) {
        node.properties.href = route + fragment;
        return;
      }
      const onDisk = path.join(REPO_ROOT, repoPath);
      if (!fs.existsSync(onDisk)) throw new Error(`${sourcePath}: link to a missing file: ${href}`);
      const kind = fs.statSync(onDisk).isDirectory() ? 'tree' : 'blob';
      node.properties.href = `${GITHUB}/${kind}/main/${repoPath.replace(/\/$/, '')}${fragment}`;
    });
  };
}

/** Wide tables and code blocks scroll inside their own box on narrow screens. */
function wrapBlocks() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (!parent || index === undefined) return;
      if (node.tagName === 'table') {
        parent.children[index] = el('div', { className: ['table-wrap'] }, [node]);
        return SKIP;
      }
      if (node.tagName === 'pre') {
        parent.children[index] = el('div', { className: ['code-block'] }, [node]);
        return SKIP;
      }
    });
  };
}

function collectHeadings(into: Heading[]) {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      const depth = Number(node.tagName.match(/^h([1-6])$/)?.[1]);
      if (!depth) return;
      into.push({ depth, id: String(node.properties.id ?? ''), text: toString(node) });
    });
  };
}

/** A table of contents of the h2 and h3 headings, placed before the first h2. */
function insertToc(headings: Heading[]) {
  return (tree: Root) => {
    const items: Element[] = [];
    let current: Element | undefined;
    for (const h of headings) {
      const link = el('li', {}, [el('a', { href: `#${h.id}`, className: ['doc-link'] }, [{ type: 'text', value: h.text }])]);
      if (h.depth === 2) {
        items.push(link);
        current = link;
      } else if (h.depth === 3 && current) {
        let sub = current.children.find((c) => isEl(c, 'ol')) as Element | undefined;
        if (!sub) current.children.push((sub = el('ol')));
        sub.children.push(link);
      }
    }
    const nav = el('nav', { className: ['toc', 'font-ui'], ariaLabelledby: 'toc-label' }, [
      el('p', { id: 'toc-label', className: ['toc-label'] }, [{ type: 'text', value: 'Contents' }]),
      el('ol', {}, items),
    ]);
    const first = tree.children.findIndex((c) => isEl(c, 'h2'));
    tree.children.splice(first === -1 ? tree.children.length : first, 0, nav);
  };
}

/**
 * The README laid out as the mockup: the tagline is the page's h1, each h2
 * opens a section, and what follows the rule is the site footer.
 */
function homeLayout(footer: { html?: Root }) {
  return (tree: Root) => {
    const nodes = tree.children.filter((n) => !(n.type === 'text' && !n.value.trim()));
    const rule = nodes.findIndex((n) => isEl(n, 'hr'));
    const body = rule === -1 ? nodes : nodes.slice(0, rule);
    footer.html = { type: 'root', children: rule === -1 ? [] : nodes.slice(rule + 1) };

    const out: RootContent[] = [];
    let section: Element | undefined;
    let sawTagline = false;
    let introParagraphs = 0;

    for (const node of body) {
      // The document's h1 is the brand, which the header already shows.
      if (isEl(node, 'h1')) continue;

      // "**Open-weight AI models, ready to run.**" → the hero heading.
      if (!sawTagline && isEl(node, 'p') && node.children.length === 1 && isEl(node.children[0], 'strong')) {
        sawTagline = true;
        const text = toString(node);
        const cut = text.indexOf(', ');
        const children: ElementContent[] =
          cut === -1
            ? [{ type: 'text', value: text }]
            : [
                { type: 'text', value: text.slice(0, cut + 2) },
                el('br'),
                el('em', {}, [{ type: 'text', value: text.slice(cut + 2) }]),
              ];
        out.push(el('h1', { className: ['hero'] }, children));
        continue;
      }

      if (isEl(node, 'h2')) {
        section = el('section', { className: ['home-section'], ariaLabelledby: node.properties.id }, [node]);
        out.push(section);
        continue;
      }

      if (!section) {
        if (isEl(node, 'p')) {
          introParagraphs += 1;
          if (introParagraphs === 1) node.properties.className = ['lead'];
          italicizeName(node);
        }
        out.push(node);
        continue;
      }

      if (isEl(node, 'ul')) linkList(node);
      // Principles: the number sits in its own grid column, the text in one block.
      if (isEl(node, 'ol')) {
        for (const li of node.children) if (isEl(li, 'li')) li.children = [el('div', {}, li.children)];
      }
      section.children.push(node);
    }
    tree.children = out;
  };
}

/** The mockup sets the project's name in italics where the intro first uses it. */
function italicizeName(p: Element) {
  const NAME = 'Open Model Kit';
  const i = p.children.findIndex((c) => c.type === 'text' && c.value.includes(NAME));
  if (i === -1) return;
  const t = p.children[i] as { type: 'text'; value: string };
  const at = t.value.indexOf(NAME);
  p.children.splice(
    i,
    1,
    { type: 'text', value: t.value.slice(0, at) },
    el('em', {}, [{ type: 'text', value: NAME }]),
    { type: 'text', value: t.value.slice(at + NAME.length) },
  );
}

/** "- **[Label →](x)** note" → a link row: the link, then its note in the quiet sans. */
function linkList(ul: Element) {
  ul.properties.className = ['link-rows'];
  for (const li of ul.children) {
    if (!isEl(li, 'li')) continue;
    const children: ElementContent[] = [];
    for (const c of li.children) {
      if (isEl(c, 'strong') && c.children.length === 1 && isEl(c.children[0], 'a')) {
        children.push(c.children[0]);
      } else if (c.type === 'text' && c.value.trim()) {
        children.push({ type: 'text', value: ' ' }, el('span', { className: ['link-note', 'font-ui'] }, [{ type: 'text', value: c.value.trim() }]));
      } else children.push(c);
    }
    li.children = children;
  }
}

/** Footer links: the README's "A · B · C" line, without the separators. */
function footerLayout(root: Root): Root {
  const children: RootContent[] = [];
  root.children.forEach((node, i) => {
    if (!isEl(node, 'p')) return;
    if (i === 0 && node.children.some((c) => isEl(c, 'a'))) {
      const links = node.children.filter((c): c is Element => isEl(c, 'a'));
      links.forEach((a) => (a.properties.className = ['doc-link']));
      children.push(el('div', { className: ['footer-links'] }, links));
    } else {
      node.properties.className = ['footer-note'];
      children.push(node);
    }
  });
  return { type: 'root', children };
}

function addLinkClass() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'a' && !node.properties.className) node.properties.className = ['doc-link'];
    });
  };
}

const cache = new Map<string, { doc: RenderedDoc; footer?: string }>();

async function run(sourcePath: string, source: string, opts: { toc?: boolean; home?: boolean } = {}) {
  const headings: Heading[] = [];
  const footer: { html?: Root } = {};
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(collectHeadings, headings)
    .use(rewriteLinks, sourcePath)
    .use(rehypeShiki, {
      theme: codeTheme,
      defaultLanguage: 'text',
      fallbackLanguage: 'text',
      langs: ['bash', 'powershell', 'yaml', 'json'],
      addLanguageClass: true,
    })
    .use(wrapBlocks);
  if (opts.toc) processor.use(insertToc, headings);
  if (opts.home) processor.use(homeLayout, footer);
  processor.use(addLinkClass).use(rehypeStringify);

  const html = String(await processor.process(source));
  const h1 = headings.find((h) => h.depth === 1);
  if (!h1) throw new Error(`${sourcePath}: no h1`);

  let footerHtml: string | undefined;
  if (footer.html) {
    const stringify = unified().use(rehypeStringify);
    footerHtml = stringify.stringify(footerLayout(footer.html));
  }
  return { doc: { title: h1.text, html, headings: headings.filter((h) => h.depth > 1) }, footer: footerHtml };
}

export async function renderDoc(sourcePath: string, source: string, opts: { toc?: boolean } = {}) {
  const key = `${sourcePath}:${opts.toc ? 'toc' : ''}`;
  if (!cache.has(key)) cache.set(key, await run(sourcePath, source, { ...opts, home: sourcePath === 'README.md' }));
  return cache.get(key)!.doc;
}

/** The site footer is the end of the README, after its rule. */
export async function renderFooter(readme: string): Promise<string> {
  await renderDoc('README.md', readme);
  return cache.get('README.md:')!.footer ?? '';
}

/** Plain text files (LICENSE, NOTICE), read as they are. */
export function readRepoFile(repoPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, repoPath), 'utf8');
}
