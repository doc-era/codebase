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
