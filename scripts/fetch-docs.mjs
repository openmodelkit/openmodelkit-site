// Before a build: make sure the Open Model Kit documents are on disk.
// With OMK_SOURCE set, that checkout is used as it is (and only read).
// Otherwise the repository is fetched into .omk-source/ at OMK_REF (main by default).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SOURCE_DIR, SOURCE_REPO } from '../source.mjs';

const git = (...args) => execFileSync('git', ['-C', SOURCE_DIR, ...args], { stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();

if (process.env.OMK_SOURCE) {
  if (!fs.existsSync(path.join(SOURCE_DIR, 'README.md'))) {
    console.error(`OMK_SOURCE=${process.env.OMK_SOURCE}: no README.md there`);
    process.exit(1);
  }
  console.log(`Documents: local checkout ${SOURCE_DIR} (read only)`);
} else {
  const ref = process.env.OMK_REF ?? 'main';
  if (!fs.existsSync(path.join(SOURCE_DIR, '.git'))) {
    fs.mkdirSync(SOURCE_DIR, { recursive: true });
    git('init', '-q');
    git('remote', 'add', 'origin', SOURCE_REPO);
  }
  git('fetch', '-q', '--depth', '1', 'origin', ref);
  git('checkout', '-q', '--detach', '--force', 'FETCH_HEAD');
  console.log(`Documents: ${SOURCE_REPO} at ${ref} (${git('rev-parse', '--short', 'HEAD')})`);
}
