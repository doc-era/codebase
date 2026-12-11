import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { parse, TYPE } from '@formatjs/icu-messageformat-parser';

const require = createRequire(import.meta.url);
const pkg = require('../index.js');

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..');
const repoRoot = path.resolve(packageRoot, '../..');

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.hbs', '.txt']);
const IGNORED_DIRS = new Set(['node_modules', '.next', 'dist', '__fixtures__', 'fixtures']);
const IGNORED_FILE = /\.(spec|test)\.[^/]+$/;

// Typed-map exception: language names are rendered from `locales`
// (e.g. `common.languages.${locale}` in LanguageSelect), so no full literal
// exists in source. Documented, not a general escape hatch.
const ALWAYS_USED_PREFIXES = ['common.languages.'];

// Literals that start with a namespace but are not catalog references, so the
// unknown-key check skips them. Org permissions are `<resource>.<action>` and
// some resources share a namespace name (`settings.edit`): they are recognised
// by where they appear (permission call sites and props), never by name.
const PERMISSION_SITE = /[Pp]ermissions?\s*(?:[:=]\s*\[?|\()\s*([^)\]\n]*)/g;
// Host names (`portal.docera.com.br`, `portal.localhost`), anchored at the end.
const HOST_NAME = /\.(localhost|com(\.br)?)$/;

function flatten(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key));
    else out[key] = v;
  }
  return out;
}

function readCatalogs(messagesDir) {
  const result = {}; // locale -> flat key -> value (key includes namespace)
  for (const locale of fs.readdirSync(messagesDir, { withFileTypes: true })) {
    if (!locale.isDirectory()) continue;
    const flat = {};
    const dir = path.join(messagesDir, locale.name);
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      const ns = file.slice(0, -'.json'.length);
      const json = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
      Object.assign(flat, flatten(json, ns));
    }
    result[locale.name] = flat;
  }
  return result;
}

function argumentNames(message) {
  const names = new Set();
  const walk = (elements) => {
    for (const el of elements) {
      if (el.type !== TYPE.literal && el.type !== TYPE.pound && el.value !== undefined) {
        names.add(el.value);
      }
      if (el.options) for (const opt of Object.values(el.options)) walk(opt.value);
      if (el.children) walk(el.children);
    }
  };
  walk(parse(message));
  return [...names].sort();
}

function listSourceFiles(root, acc = []) {
  if (!fs.existsSync(root)) return acc;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) listSourceFiles(path.join(root, entry.name), acc);
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name)) && !IGNORED_FILE.test(entry.name)) {
      acc.push(path.join(root, entry.name));
    }
  }
  return acc;
}

const LITERAL = /(["'`])([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\1/g;

function collectLiterals(sourceRoots) {
  const literals = new Set();
  const permissions = new Set();
  for (const root of sourceRoots) {
    for (const file of listSourceFiles(root)) {
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(LITERAL)) literals.add(m[2]);
      for (const site of text.matchAll(PERMISSION_SITE)) {
        for (const m of site[1].matchAll(LITERAL)) permissions.add(m[2]);
      }
    }
  }
  return { literals, permissions };
}

// A literal is a catalog reference when it starts with `<namespace>.`; it must
// then be a leaf key or an ancestor of one (e.g. `notifications.x` + `.title`).
function danglingReferences(literals, permissions, allKeys, namespaces) {
  const known = new Set();
  for (const key of allKeys) {
    const segments = key.split('.');
    for (let n = 2; n <= segments.length; n++) known.add(segments.slice(0, n).join('.'));
  }
  const prefixes = namespaces.map((ns) => `${ns}.`);
  return [...literals]
    .filter((lit) => prefixes.some((p) => lit.startsWith(p) && lit.length > p.length))
    .filter((lit) => !known.has(lit))
    .filter((lit) => !permissions.has(lit) && !HOST_NAME.test(lit))
    .sort();
}

function isUsed(key, literals) {
  if (ALWAYS_USED_PREFIXES.some((p) => key.startsWith(p))) return true;
  const segments = key.split('.');
  // Full key, or an ancestor path with at least two segments.
  for (let n = segments.length; n >= 2; n--) {
    if (literals.has(segments.slice(0, n).join('.'))) return true;
  }
  return false;
}

export function checkCatalogs({
  messagesDir,
  sourceRoots,
  locales: expectedLocales = pkg.locales,
  namespaces = pkg.namespaces,
}) {
  const errors = [];
  const catalogs = readCatalogs(messagesDir);
  const locales = Object.keys(catalogs).sort();

  for (const locale of expectedLocales) {
    if (!locales.includes(locale)) errors.push(`missing locale directory: messages/${locale} (listed in locales)`);
  }
  for (const locale of locales) {
    if (!expectedLocales.includes(locale)) errors.push(`extra locale directory: messages/${locale} (not in locales)`);
  }
  const allKeys = new Set(locales.flatMap((l) => Object.keys(catalogs[l])));

  for (const locale of locales) {
    for (const key of [...allKeys].sort()) {
      if (!(key in catalogs[locale])) errors.push(`[${locale}] missing key: ${key}`);
    }
  }

  for (const locale of locales) {
    for (const [key, value] of Object.entries(catalogs[locale])) {
      if (typeof value !== 'string' || value.trim() === '') {
        errors.push(`[${locale}] empty value: ${key}`);
      }
    }
  }

  for (const key of [...allKeys].sort()) {
    const args = {};
    for (const locale of locales) {
      const value = catalogs[locale][key];
      if (typeof value !== 'string' || value === '') continue;
      try {
        args[locale] = argumentNames(value).join(',');
      } catch (err) {
        errors.push(`[${locale}] invalid ICU message: ${key} (${err.message})`);
      }
    }
    const distinct = new Set(Object.values(args));
    if (distinct.size > 1) {
      const detail = Object.entries(args).map(([l, a]) => `${l}={${a}}`).join(' ');
      errors.push(`ICU argument mismatch (placeholder names differ): ${key} ${detail}`);
    }
  }

  const { literals, permissions } = collectLiterals(sourceRoots);
  for (const key of [...allKeys].sort()) {
    if (!isUsed(key, literals)) errors.push(`unused key (no full literal in source): ${key}`);
  }
  for (const lit of danglingReferences(literals, permissions, allKeys, namespaces)) {
    errors.push(`unknown key referenced in source (not a key or key prefix): ${lit}`);
  }

  return { errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { errors } = checkCatalogs({
    messagesDir: path.join(packageRoot, 'messages'),
    sourceRoots: ['apps/web/src', 'apps/portal/src', 'apps/api/src'].map((p) => path.join(repoRoot, p)),
  });
  if (errors.length) {
    console.error(`i18n catalog check failed (${errors.length}):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('i18n catalogs OK');
}
