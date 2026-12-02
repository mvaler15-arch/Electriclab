// Regenera la llista de fitxers precachejats al service worker i n'incrementa la versió.
// Ús: node tools/build-sw.mjs
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.webmanifest', 'css', 'js', 'icons'];
const files = [];
const walk = (p) => {
  const full = join(root, p);
  if (statSync(full).isDirectory()) readdirSync(full).forEach((f) => walk(join(p, f)));
  else files.push(p);
};
include.forEach(walk);
files.sort();
const hash = createHash('sha1');
files.forEach((f) => hash.update(readFileSync(join(root, f))));
const version = hash.digest('hex').slice(0, 10);
const list = ['./', ...files.map((f) => `./${f}`)];
let sw = readFileSync(join(root, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '.*?';/, `const VERSION = '${version}';`);
sw = sw.replace(/const ASSETS = \[[\s\S]*?\];/, `const ASSETS = ${JSON.stringify(list, null, 2)};`);
writeFileSync(join(root, 'sw.js'), sw);
console.log(`sw.js actualitzat: ${list.length} fitxers, versió ${version}`);
