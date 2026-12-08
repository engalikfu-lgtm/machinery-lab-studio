// Builds the GitHub Pages site (the web app with its vendor files) into _site/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'app'), out, { recursive: true });
fs.rmSync(path.join(out, 'package.json'), { force: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('pages: site ready in _site/');
