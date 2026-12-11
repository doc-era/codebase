import { promises as fs } from 'fs';
import { defaultLocale, Locale, MessageKey } from '@doc-era/i18n';
import * as Handlebars from 'handlebars';

/** What the `t` helper needs, passed in the root render data. */
export type TemplateTranslator = {
  t(locale: Locale, key: MessageKey, params?: Record<string, unknown>): string;
};

/**
 * Isolated Handlebars environment: the `t` helper lives here and nowhere else,
 * so the global Handlebars singleton (used by the mailer) is untouched.
 *
 * `{{t "emails.base.rights" year=year}}` translates in the locale of
 * `@root.__locale`, through the translator in `@root.__i18n`. Both come from
 * the render data, so no state is shared between concurrent renders.
 */
const environment = Handlebars.create();

environment.registerHelper(
  't',
  function (key: string, options: Handlebars.HelperOptions): string {
    const root = options.data?.root ?? {};
    const i18n: TemplateTranslator | undefined = root.__i18n;
    if (!i18n) return key;
    const locale: Locale = root.__locale ?? defaultLocale;
    return i18n.t(locale, key as MessageKey, options.hash);
  },
);

/**
 * `{{tStrong "key" name=value}}`: like `t`, but every param is HTML-escaped and
 * wrapped in `<strong>`, and the result is marked safe. This keeps markup out
 * of the catalog strings while letting a sentence bold its values, in the
 * word order of each language. A param whose name ends in `Plain` is escaped
 * but not bolded (`dueLabelPlain`). Only for the HTML templates.
 */
environment.registerHelper(
  'tStrong',
  function (key: string, options: Handlebars.HelperOptions) {
    const root = options.data?.root ?? {};
    const i18n: TemplateTranslator | undefined = root.__i18n;
    if (!i18n) return key;
    const locale: Locale = root.__locale ?? defaultLocale;
    const params = Object.fromEntries(
      Object.entries(options.hash).map(([name, value]) => {
        const escaped = Handlebars.escapeExpression(String(value ?? ''));
        return [
          name,
          name.endsWith('Plain') ? escaped : `<strong>${escaped}</strong>`,
        ];
      }),
    );
    return new Handlebars.SafeString(i18n.t(locale, key as MessageKey, params));
  },
);

/** `{{tUpper "key"}}`: `t` in capitals, for the headings of text emails. */
environment.registerHelper(
  'tUpper',
  function (key: string, options: Handlebars.HelperOptions): string {
    const root = options.data?.root ?? {};
    const i18n: TemplateTranslator | undefined = root.__i18n;
    if (!i18n) return key;
    const locale: Locale = root.__locale ?? defaultLocale;
    return i18n
      .t(locale, key as MessageKey, options.hash)
      .toLocaleUpperCase(locale);
  },
);

/**
 * Compiled Handlebars templates by file path. Templates ship with the build
 * and never change while the process runs, so each one is read and compiled
 * once. A failed read is not cached, so the next call tries again.
 */
const cache = new Map<string, Promise<Handlebars.TemplateDelegate>>();

export function compiledTemplate(
  templatePath: string,
): Promise<Handlebars.TemplateDelegate> {
  let compiled = cache.get(templatePath);
  if (!compiled) {
    compiled = fs
      .readFile(templatePath, 'utf-8')
      .then((source) => environment.compile(source));
    cache.set(templatePath, compiled);
    compiled.catch(() => cache.delete(templatePath));
  }
  return compiled;
}
