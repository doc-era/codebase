'use strict';

function formatDate(date, locale, opts) {
  const value = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(locale, opts).format(value);
}

function formatNumber(n, locale, opts) {
  return new Intl.NumberFormat(locale, opts).format(n);
}

module.exports = { formatDate, formatNumber };
