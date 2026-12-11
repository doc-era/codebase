import type { MessageKey } from "@doc-era/i18n";

/**
 * What non-component helpers (zod schema factories, badge builders) need from
 * `useTranslations()`: a full catalog key plus ICU values. Keep keys literal at
 * the call site so the unused-key check still sees them.
 */
export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;
