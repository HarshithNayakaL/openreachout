// Package the committed frontend for Workers on Windows, macOS, and Linux.
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPublicAsset } from './public-assets.mjs';

const worker = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = resolve(worker, '../web');
const output = resolve(worker, 'public');
// The only recursively replaced directory must be this Worker's generated output.
if (relative(worker, output) !== 'public') throw new Error('Unexpected asset output directory.');
await readFile(resolve(web, 'index.html')); // Fail before replacing assets if the build is missing.
await rm(output, { recursive: true, force: true });
await mkdir(resolve(output, 'assets'), { recursive: true });
await cp(web, resolve(output, 'assets'), {
  recursive: true,
  filter: source => isPublicAsset(web, source),
});
await rm(resolve(output, 'assets/index.html'), { force: true });
await cp(resolve(web, 'index.html'), resolve(output, 'index.html'));
await cp(resolve(worker, 'static/_headers'), resolve(output, '_headers'));
await cp(resolve(worker, 'static/.assetsignore'), resolve(output, '.assetsignore'));
console.log(`Worker assets ready: ${output}`);
