import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatNumber } from '../format.js';

test('formatDate follows locale and time zone', () => {
  const opts = { dateStyle: 'short', timeZone: 'America/Sao_Paulo' };
  assert.equal(formatDate('2026-12-10T15:00:00Z', 'pt-BR', opts), '10/12/2026');
  assert.equal(formatDate(new Date('2026-12-10T15:00:00Z'), 'en', opts), '12/10/26');
});

test('formatNumber follows locale', () => {
  assert.equal(formatNumber(1234.5, 'pt-BR'), '1.234,5');
  assert.equal(formatNumber(1234.5, 'en'), '1,234.5');
});
