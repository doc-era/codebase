import type { Locale, MessageKey } from '@doc-era/i18n';
import type { I18nService } from '../../shared/i18n/i18n.service';

/**
 * Stable codes stored as the actor name of automatic entries. Readers turn
 * them into text in their own language; rows written before the codes
 * existed keep their stored Portuguese text.
 */
export const SystemActor = {
  TRASH_CLEANUP: 'system:trashCleanup',
  PORTAL_SIGNED_SHARE: 'system:portalSignedShare',
} as const;

const SYSTEM_ACTOR_KEYS: Record<string, MessageKey> = {
  [SystemActor.TRASH_CLEANUP]: 'audit.systemActors.trashCleanup',
  [SystemActor.PORTAL_SIGNED_SHARE]: 'audit.systemActors.portalSignedShare',
};

/** Text of a stored actor name: a known code is translated, anything else is kept as is. */
export function actorNameText<T extends string | null | undefined>(
  i18n: I18nService,
  locale: Locale,
  name: T,
): T | string {
  const key = name ? SYSTEM_ACTOR_KEYS[name] : undefined;
  return key ? i18n.t(locale, key) : name;
}

/** A security alert's description in `locale`; old rows without a key show the stored text. */
export function alertDescriptionText(
  i18n: I18nService,
  locale: Locale,
  alert: {
    description: string;
    descriptionKey?: string | null;
    descriptionParams?: Record<string, unknown> | null;
  },
): string {
  const key = alert.descriptionKey;
  return key && i18n.has(key)
    ? i18n.t(locale, key, alert.descriptionParams ?? {})
    : alert.description;
}
