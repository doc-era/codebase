import type { Locale } from '@doc-era/i18n';

export type SendEmailParams<T> = {
  to: string;
  subject: string;
  data: T;
  locale?: Locale;
};
