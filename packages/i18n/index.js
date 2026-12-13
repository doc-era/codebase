'use strict';

const locales = Object.freeze(['pt-BR', 'en']);
const defaultLocale = 'pt-BR';
const namespaces = Object.freeze([
  'common',
  'errors',
  'validation',
  'emails',
  'notifications',
  'permissionSets',
  'settings',
  'portal',
  'pdf',
  'signing',
  'auth',
  'public',
  'documents',
  'workflows',
  'org',
  'customers',
  'billing',
  'audit',
]);

function isLocale(value) {
  return typeof value === 'string' && locales.includes(value);
}

/** Maps a BCP-47 tag to a supported locale (exact, then language-only), or null. */
function matchLocale(tag) {
  if (typeof tag !== 'string') return null;
  const normalized = tag.trim().toLowerCase();
  if (!normalized) return null;
  const exact = locales.find((l) => l.toLowerCase() === normalized);
  if (exact) return exact;
  const language = normalized.split(/[-_]/)[0];
  return locales.find((l) => l.toLowerCase().split('-')[0] === language) ?? null;
}

function resolveLocale(...candidates) {
  for (const candidate of candidates) {
    const match = matchLocale(candidate);
    if (match) return match;
  }
  return defaultLocale;
}

function negotiateAcceptLanguage(header) {
  if (typeof header !== 'string' || !header.trim()) return null;
  const ranges = [];
  header.split(',').forEach((part, index) => {
    const [tag, ...params] = part.split(';').map((s) => s.trim());
    if (!tag || tag === '*') return;
    let q = 1;
    for (const param of params) {
      const m = /^q=(\d(?:\.\d{0,3})?)$/i.exec(param);
      if (m) q = Number(m[1]);
      else if (/^q=/i.test(param)) q = 0;
    }
    const locale = matchLocale(tag);
    if (locale && q > 0) ranges.push({ locale, q, index });
  });
  ranges.sort((a, b) => b.q - a.q || a.index - b.index);
  return ranges.length ? ranges[0].locale : null;
}

const cache = new Map();

function getMessages(locale) {
  if (!isLocale(locale)) {
    throw new Error(`Unsupported locale: ${String(locale)}`);
  }
  let messages = cache.get(locale);
  if (!messages) {
    messages = {};
    for (const ns of namespaces) {
      // Literal-ish path keeps bundlers able to trace the catalog files.
      messages[ns] = require(`./messages/${locale}/${ns}.json`);
    }
    cache.set(locale, messages);
  }
  return messages;
}

module.exports = {
  locales,
  defaultLocale,
  namespaces,
  isLocale,
  resolveLocale,
  negotiateAcceptLanguage,
  getMessages,
};
