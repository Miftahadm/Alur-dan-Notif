#!/usr/bin/env node
/**
 * Automated Version & CHANGELOG.md generator for Alur & Notif
 * Usage: node scripts/bump-version.mjs [major|minor|patch] "Summary of change"
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkgPath = path.join(root, 'package.json');
const changelogPath = path.join(root, 'CHANGELOG.md');

const bumpType = process.argv[2] || 'patch';
const summary = process.argv[3] || 'Pembaruan alur kerja dan sinkronisasi inti.';

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const current = (pkg.version && pkg.version !== '0.0.0' ? pkg.version : '1.4.0')
  .split('.')
  .map((n) => parseInt(n, 10) || 0);

let [major, minor, patch] = current;
if (bumpType === 'major') {
  major += 1;
  minor = 0;
  patch = 0;
} else if (bumpType === 'minor') {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const nextVersion = `${major}.${minor}.${patch}`;
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

const today = new Date().toISOString().slice(0, 10);
const entry = `\n## [${nextVersion}] - ${today}\n### Changed\n- ${summary}\n`;

const existing = fs.existsSync(changelogPath)
  ? fs.readFileSync(changelogPath, 'utf8')
  : '# Changelog — Alur & Notif\n';

const headerEnd = existing.indexOf('\n## ');
const updatedChangelog =
  headerEnd === -1
    ? existing + entry
    : existing.slice(0, headerEnd) + entry + existing.slice(headerEnd);

fs.writeFileSync(changelogPath, updatedChangelog, 'utf8');
console.log(`Updated version to ${nextVersion} and recorded entry in CHANGELOG.md`);
