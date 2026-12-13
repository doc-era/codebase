import type common from './messages/pt-BR/common.json';
import type errors from './messages/pt-BR/errors.json';
import type validation from './messages/pt-BR/validation.json';
import type emails from './messages/pt-BR/emails.json';
import type notifications from './messages/pt-BR/notifications.json';
import type permissionSets from './messages/pt-BR/permissionSets.json';
import type settings from './messages/pt-BR/settings.json';
import type portal from './messages/pt-BR/portal.json';
import type pdf from './messages/pt-BR/pdf.json';
import type signing from './messages/pt-BR/signing.json';
import type auth from './messages/pt-BR/auth.json';
import type publicPages from './messages/pt-BR/public.json';
import type documents from './messages/pt-BR/documents.json';
import type workflows from './messages/pt-BR/workflows.json';
import type org from './messages/pt-BR/org.json';
import type customers from './messages/pt-BR/customers.json';
import type billing from './messages/pt-BR/billing.json';
import type audit from './messages/pt-BR/audit.json';

export declare const locales: readonly ['pt-BR', 'en'];
export type Locale = (typeof locales)[number];
export declare const defaultLocale: 'pt-BR';
export declare const namespaces: readonly string[];

export declare function isLocale(value: unknown): value is Locale;
export declare function resolveLocale(
  ...candidates: Array<string | null | undefined>
): Locale;
export declare function negotiateAcceptLanguage(
  header: string | null | undefined,
): Locale | null;

/** pt-BR is the source of truth for the catalog shape. */
export type Messages = {
  common: typeof common;
  errors: typeof errors;
  validation: typeof validation;
  emails: typeof emails;
  notifications: typeof notifications;
  permissionSets: typeof permissionSets;
  settings: typeof settings;
  portal: typeof portal;
  pdf: typeof pdf;
  signing: typeof signing;
  auth: typeof auth;
  public: typeof publicPages;
  documents: typeof documents;
  workflows: typeof workflows;
  org: typeof org;
  customers: typeof customers;
  billing: typeof billing;
  audit: typeof audit;
};

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** All dotted leaf paths of `Messages`, e.g. `common.languages.en`. */
export type MessageKey = Paths<Messages>;

export declare function getMessages(locale: Locale): Messages;
