import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, cp, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { isPublicAsset } from './public-assets.mjs';

test('asset copying excludes real environment files and templates at every depth', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'openreachout-assets-'));
  const source = join(fixture, 'web');
  const output = join(fixture, 'public');
  const privatePaths = ['.env', '.env.example', '.env.production', '.dev.vars', '.dev.vars.example', 'nested/.env.local', '.git/config', 'node_modules/pkg/index.js'];
  try {
    for (const path of [...privatePaths, 'index.html', 'client/assets/app.js', 'landing/fonts/geist.woff2']) {
      const file = join(source, path);
      await mkdir(join(file, '..'), { recursive: true });
      await writeFile(file, path.includes('.env') || path.includes('.vars') ? 'FAKE_TEST_KEY=not-a-real-secret' : 'public fixture');
    }
    const privateDirectory = join(fixture, 'private');
    await mkdir(privateDirectory);
    await writeFile(join(privateDirectory, 'credentials.txt'), 'FAKE_TEST_KEY=not-a-real-secret');
    await symlink(privateDirectory, join(source, 'public-looking-link'), process.platform === 'win32' ? 'junction' : 'dir');
    await cp(source, output, { recursive: true, filter: path => isPublicAsset(source, path) });
    const files = (await readdir(output, { recursive: true })).map(path => path.split(sep).join('/'));
    for (const path of privatePaths) assert.ok(!files.includes(path), path);
    assert.ok(files.includes('client/assets/app.js'));
    assert.ok(files.includes('landing/fonts/geist.woff2'));
    assert.ok(!files.includes('public-looking-link'));
  } finally {
    // Delete only this test's newly created fixture under the OS temporary directory.
    const location = relative(tmpdir(), fixture);
    assert.ok(location.startsWith('openreachout-assets-') && !location.includes(sep));
    await rm(fixture, { recursive: true, force: true });
  }
});
