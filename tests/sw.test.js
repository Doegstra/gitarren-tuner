import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url));
const source = read('sw.js').toString();
const files = [...source.match(/const FILES = \[(.*?)\];/s)[1].matchAll(/'(.+?)'/g)].map((m) => m[1]);

test('Offline-Liste enthält genau die Dateien der App', () => {
  const expected = ['./', 'manifest.webmanifest'];
  for (const [folder, type] of [['css', '.css'], ['js', '.js'], ['fonts', '.woff2'], ['icons', '.png']]) {
    for (const name of readdirSync(new URL(`../${folder}`, import.meta.url))) {
      if (name.endsWith(type)) expected.push(`${folder}/${name}`);
    }
  }
  assert.deepEqual([...files].sort(), expected.sort());
});

test('Version in sw.js passt zum Inhalt, sonst kommt das Update nicht an', () => {
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(read(file === './' ? 'index.html' : file));
  const version = hash.digest('hex').slice(0, 12);
  const current = source.match(/const VERSION = '(.*?)'/)[1];
  assert.equal(current, version, `Dateien haben sich geändert. In sw.js eintragen: const VERSION = '${version}';`);
});
