import test from 'node:test';
import assert from 'node:assert/strict';
import i18n from '../index.js';

const { resolveLocale, negotiateAcceptLanguage, getMessages } = i18n;

test('resolveLocale picks first supported candidate', () => {
  assert.equal(resolveLocale('fr', 'en-US'), 'en');
  assert.equal(resolveLocale('pt'), 'pt-BR');
  assert.equal(resolveLocale('pt-PT'), 'pt-BR');
  assert.equal(resolveLocale(null, undefined), 'pt-BR');
});

test('negotiateAcceptLanguage honours q-weights', () => {
  assert.equal(negotiateAcceptLanguage('fr;q=1, en;q=0.8, pt-BR;q=0.9'), 'pt-BR');
  assert.equal(negotiateAcceptLanguage('en-US,en;q=0.9'), 'en');
  assert.equal(negotiateAcceptLanguage('*'), null);
  assert.equal(negotiateAcceptLanguage('garbage;;q=x'), null);
  assert.equal(negotiateAcceptLanguage(undefined), null);
});

test('getMessages returns the catalog of a locale', () => {
  assert.equal(getMessages('en').common.languages.en, 'English');
  assert.equal(getMessages('pt-BR').common.languages['pt-BR'], 'Português (Brasil)');
  assert.equal(getMessages('en'), getMessages('en'));
});

test('negotiateAcceptLanguage excludes q=0', () => {
  assert.equal(negotiateAcceptLanguage('en;q=0, pt-BR;q=0.5'), 'pt-BR');
});

test('resolveLocale accepts underscore tags', () => {
  assert.equal(resolveLocale('pt_BR'), 'pt-BR');
});

test('getMessages throws for unsupported locale', () => {
  assert.throws(() => getMessages('fr'));
});
