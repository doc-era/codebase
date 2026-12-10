import { getMessages, Locale, MessageKey, Messages } from '@doc-era/i18n';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { IntlMessageFormat } from 'intl-messageformat';

export const I18N_MESSAGES = 'I18N_MESSAGES';
export type MessagesProvider = (locale: Locale) => Messages;
export const defaultMessagesProvider: MessagesProvider = getMessages;

@Injectable()
export class I18nService {
  private readonly logger = new Logger(I18nService.name);
  private readonly formats = new Map<string, IntlMessageFormat>();

  constructor(
    @Inject(I18N_MESSAGES) private readonly messages: MessagesProvider,
  ) {}

  private lookup(locale: Locale, key: string): string | undefined {
    let node: unknown = this.messages(locale);
    for (const part of key.split('.')) {
      if (node === null || typeof node !== 'object') return undefined;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === 'string' ? node : undefined;
  }

  has(key: string): key is MessageKey {
    return this.lookup('pt-BR', key) !== undefined;
  }

  t(locale: Locale, key: MessageKey, params?: Record<string, unknown>): string {
    const cacheKey = `${locale}:${key}`;
    let format = this.formats.get(cacheKey);
    if (!format) {
      const raw = this.lookup(locale, key);
      if (raw === undefined) {
        this.logger.warn(`Missing translation: ${cacheKey}`);
        return key;
      }
      try {
        format = new IntlMessageFormat(raw, locale);
      } catch (error) {
        this.logger.warn(
          `Invalid message ${cacheKey}: ${(error as Error).message}`,
        );
        return key;
      }
      this.formats.set(cacheKey, format);
    }
    try {
      return String(format.format(params as any));
    } catch (error) {
      this.logger.warn(
        `Cannot format ${cacheKey}: ${(error as Error).message}`,
      );
      return key;
    }
  }
}
