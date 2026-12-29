import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync('src/main.tsx', 'utf8');
const source = fs.readFileSync('src/lib/pagecode.tsx', 'utf8');
// The function is taken from the source: Node does not read .tsx files.
const body = /export function routeOf\(pathname: string\) \{([\s\S]*?)\n\}/.exec(source)[1];
const routeOf = new Function('pathname', body);

test('every address finds the code of its own page', () => {
  assert.equal(routeOf('/'), '');
  assert.equal(routeOf('/packs'), 'packs');
  assert.equal(routeOf('/packs/'), 'packs');
  assert.equal(routeOf('/packs/netflix-arcane'), 'packs/:id');
  const files = [...main.matchAll(/pageFrom\('([^']+)'/g)].map(x => x[1]);
  const routes = [...main.matchAll(/path="([^"*]+)" element=\{<Suspense/g)].map(x => x[1]);
  assert.ok(files.length >= 10);
  assert.deepEqual([...files].sort(), [...routes].sort());
  for (const f of files) assert.equal(routeOf('/' + f.replace(':id', 'x')), f);
});
