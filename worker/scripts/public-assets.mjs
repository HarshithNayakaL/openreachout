import { relative, sep, isAbsolute } from 'node:path';
import { lstat } from 'node:fs/promises';

// Environment templates are documentation, never website assets.
export async function isPublicAsset(root, source) {
  const path = relative(root, source);
  if (isAbsolute(path) || path.startsWith('..' + sep) || path === '..') return false;
  const permitted = path.split(sep).every(part =>
    !/^\.env(?:\.|$)/i.test(part) &&
    !/^\.dev\.vars(?:\.|$)/i.test(part) &&
    !['.git', '.wrangler', 'node_modules'].includes(part.toLowerCase()),
  );
  // A public-looking symlink must not upload a private file from elsewhere.
  if (!permitted) return false;
  const entry = await lstat(source);
  return entry.isFile() || entry.isDirectory();
}
