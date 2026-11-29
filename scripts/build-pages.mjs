// Builds a clean static bundle in `_site/` for GitHub Pages deployment
// Copies `public/*` and `docs/*` (into `_site/docs/`) + `.nojekyll`

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, '_site');

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), outDir, { recursive: true });
fs.cpSync(path.join(root, 'docs'), path.join(outDir, 'docs'), { recursive: true });
fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf8');

console.log('Built _site/ bundle for GitHub Pages.');
