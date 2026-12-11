import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCatalogs } from '../scripts/check-catalogs.mjs';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function run(name) {
  const dir = path.join(fixtures, name);
  return checkCatalogs({
    messagesDir: path.join(dir, 'messages'),
    sourceRoots: [path.join(dir, 'src')],
    namespaces: ['ns'],
  });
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

test('unknown key in a .ts literal (DTO message) is reported', () => {
  const { errors } = run('unknown-ts');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(/unknown key/i.test(errors[0]) && errors[0].includes('ns.a.missing'));
});

test('unknown key in a .hbs template is reported', () => {
  const { errors } = run('unknown-hbs');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(/unknown key/i.test(errors[0]) && errors[0].includes('ns.nope'));
});

test('a literal that is a prefix of existing keys is not an unknown key', () => {
  assert.deepEqual(run('prefix'), { errors: [] });
});

test('.txt templates count as usage', () => {
  assert.deepEqual(run('txt-usage'), { errors: [] });
});

test('unknown key in a .txt template is reported', () => {
  const { errors } = run('txt-unknown');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(errors[0].includes('ns.a.gone'));
});

test('locale directory not in `locales` is reported', () => {
  const { errors } = run('extra-locale');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(/extra locale/i.test(errors[0]) && errors[0].includes('fr'));
});

test('locale in `locales` without a directory is reported', () => {
  const { errors } = run('missing-locale');
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.ok(/missing locale/i.test(errors[0]) && errors[0].includes('en'));
});

test('permission call sites and host names are not catalog references', () => {
  const { errors } = checkCatalogs({
    messagesDir: path.join(fixtures, 'clean', 'messages'),
    sourceRoots: [path.join(fixtures, 'clean', 'src'), path.join(fixtures, 'permission-sites')],
    namespaces: ['ns', 'settings', 'portal'],
  });
  assert.deepEqual(errors, []);
});

test('action-like and host-like keys outside permission sites are reported', () => {
  const { errors } = checkCatalogs({
    messagesDir: path.join(fixtures, 'clean', 'messages'),
    sourceRoots: [path.join(fixtures, 'clean', 'src'), path.join(fixtures, 'action-like-keys')],
    namespaces: ['ns', 'common', 'errors', 'emails', 'settings'],
  });
  for (const key of ['common.delete', 'errors.download', 'emails.org.invite', 'settings.app.title']) {
    assert.ok(errors.some((e) => /unknown key/i.test(e) && e.endsWith(key)), `${key}\n${errors.join('\n')}`);
  }
  assert.equal(errors.length, 4, errors.join('\n'));
});
