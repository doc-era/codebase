import { promises as fs } from 'fs';
import * as Handlebars from 'handlebars';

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
      .then((source) => Handlebars.compile(source));
    cache.set(templatePath, compiled);
    compiled.catch(() => cache.delete(templatePath));
  }
  return compiled;
}
