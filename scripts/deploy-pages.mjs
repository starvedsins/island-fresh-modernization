// One-command GitHub Pages deployer (pushes `_site/` to the `gh-pages` branch)
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const siteDir = path.join(root, '_site');

execSync('node scripts/build-pages.mjs', { cwd: root, stdio: 'inherit' });

const remoteUrl = execSync('git remote get-url origin', { cwd: root, encoding: 'utf8' }).trim();

execSync('git init -b gh-pages', { cwd: siteDir, stdio: 'inherit' });
execSync('git add -A', { cwd: siteDir, stdio: 'inherit' });
execSync('git commit -m "Deploy Island Fresh live bundle to GitHub Pages"', { cwd: siteDir, stdio: 'inherit' });
execSync(`git push -f "${remoteUrl}" gh-pages:gh-pages`, { cwd: siteDir, stdio: 'inherit' });

fs.rmSync(path.join(siteDir, '.git'), { recursive: true, force: true });
console.log('Published _site/ to origin/gh-pages successfully.');
