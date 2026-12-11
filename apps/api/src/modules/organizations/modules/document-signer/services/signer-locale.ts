import { Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';

/**
 * Language of an email to a signer, resolved when the email is sent (never
 * stored in a queued message), so a language the signer picked after the
 * request was created is honoured.
 *
 * Organization members sign as users: their own account language. External
 * signers (including clients) use their signer language, else the
 * organization default.
 */
export function localeForSignerEmail(
  i18n: I18nService,
  signer: { id: string; isExternal: boolean; userId: string | null },
): Promise<Locale> {
  return !signer.isExternal && signer.userId
    ? i18n.localeForUser(signer.userId)
    : i18n.localeForSigner(signer.id);
}
