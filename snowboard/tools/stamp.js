// Trägt einen Fingerabdruck aller Spieldateien als Cache-Version in sw.js ein.
// Nach jeder Änderung: npm run stamp. Sonst bekommen installierte Apps die neue Version nicht.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);

export function fingerprint(files) {
  const h = createHash('sha256');
  for (const f of files) if (f !== './') h.update(f).update(readFileSync(new URL(f, root)));
  return h.digest('hex').slice(0, 12);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = new URL('sw.js', root), src = readFileSync(path, 'utf8');
  const files = [...src.match(/const FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const version = fingerprint(files);
  writeFileSync(path, src.replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`));
  console.log(`sw.js: ${version}`);
}
