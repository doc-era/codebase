import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCatalogs } from '../scripts/check-catalogs.mjs';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function run(name) {
  const dir = path.join(fixtures, name);
  return checkCatalogs({ messagesDir: path.join(dir, 'messages'), sourceRoots: [path.join(dir, 'src')] });
}

test('clean fixture has no errors', () => {
  assert.deepEqual(run('clean'), { errors: [] });
});

test('missing key in en is reported with locale and key', () => {
  const { errors } = run('missing');
  assert.ok(errors.some((e) => e.includes('en') && e.includes('ns.b')), errors.join('\n'));
});

test('ICU argument name mismatch is reported', () => {
  const { errors } = run('placeholder');
  assert.ok(errors.some((e) => /placeholder|argument/i.test(e) && e.includes('ns.a')), errors.join('\n'));
});

test('empty string is reported', () => {
  const { errors } = run('empty');
  assert.ok(errors.some((e) => /empty/i.test(e) && e.includes('ns.a')), errors.join('\n'));
});

test('unreferenced key is reported as unused', () => {
  const { errors } = run('unused');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(/unused/i.test(errors[0]) && errors[0].includes('ns.b'));
});

test('ancestor literal with 2+ segments marks leaves used; 1 segment does not', () => {
  const { errors } = run('ancestor');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(errors[0].includes('ns.top.leaf'));
});
