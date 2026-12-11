#!/usr/bin/env node
/**
 * Copies .githooks/pre-commit into this clone's git hooks directory.
 * npm install runs this. It does not change git config.
 */
import { chmodSync, copyFileSync, mkdirSync } from 'fs';
import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let hooksPath;
try {
  hooksPath = execSync('git rev-parse --git-path hooks', {
    cwd: root,
    encoding: 'utf8'
  }).trim();
} catch {
  console.log('install-hooks: not a git checkout, skipping');
  process.exit(0);
}

const hooksDir = path.resolve(root, hooksPath);
mkdirSync(hooksDir, { recursive: true });
const dest = path.join(hooksDir, 'pre-commit');
copyFileSync(path.join(root, '.githooks', 'pre-commit'), dest);
chmodSync(dest, 0o755);
console.log('installed pre-commit hook at', dest);
