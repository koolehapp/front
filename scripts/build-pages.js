import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist');

process.env.VITE_BASE = process.env.VITE_BASE || '/front/';

await build({ root: rootDir, base: process.env.VITE_BASE });

fs.copyFileSync(path.join(outDir, 'index.html'), path.join(outDir, '404.html'));
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

process.stdout.write(`✅ GitHub Pages build ready in dist/ (base: ${process.env.VITE_BASE})\n`);
