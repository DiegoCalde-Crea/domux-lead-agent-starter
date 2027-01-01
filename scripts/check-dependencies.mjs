import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const manifest = read('package.json');
const lock = read('package-lock.json');
const fields = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'bundleDependencies', 'bundledDependencies'];

for (const metadata of [manifest, lock, lock.packages['']]) {
  for (const field of fields) assert.equal(Object.keys(metadata[field] ?? {}).length, 0, field);
}
assert.deepEqual(Object.keys(lock.packages), ['']);
assert.equal(lock.name, manifest.name);
assert.equal(lock.version, manifest.version);
assert.equal(lock.packages[''].version, manifest.version);
assert.deepEqual(lock.packages[''].engines, manifest.engines);
console.log('Dependencias npm directas y transitivas: 0.');
