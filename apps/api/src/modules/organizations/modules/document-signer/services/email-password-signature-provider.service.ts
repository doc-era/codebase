import { Injectable } from '@nestjs/common';
import { defaultLocale, type Locale, type MessageKey } from '@doc-era/i18n';
import { formatDate } from '@doc-era/i18n/format';
import {
  ISignatureProvider,
  SignatureInfo,
  SignatureRenderFormat,
} from './signature-provider.interface';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { I18nService } from '../../../../../shared/i18n/i18n.service';

const AUTH_METHOD_KEYS: Record<SignatureAuthMethod, MessageKey> = {
  [SignatureAuthMethod.EMAIL_PASSWORD]: 'pdf.authMethods.emailPassword',
  [SignatureAuthMethod.CERTIFICATE]: 'pdf.authMethods.certificate',
  [SignatureAuthMethod.EXTERNAL_EMAIL_CODE]:
    'pdf.authMethods.externalEmailCode',
  [SignatureAuthMethod.PORTAL_SESSION]: 'pdf.authMethods.portalSession',
};

/**
 * Signature provider for email/password authentication
 * Renders simple visual signature information
 */
@Injectable()
export class EmailPasswordSignatureProvider implements ISignatureProvider {
  constructor(private readonly i18n: I18nService) {}

  public renderSignatureInfo(
    signature: SignatureInfo,
    { locale, timeZone }: SignatureRenderFormat,
  ): string[] {
    const formattedDate = formatDate(signature.signedAt, locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone,
    });

    return [
      this.i18n.t(locale, 'pdf.stamp.signedBy', {
        name: `${signature.name} (${signature.email})`,
      }),
      this.i18n.t(locale, 'pdf.stamp.dateTime', { date: formattedDate }),
      this.i18n.t(locale, 'pdf.stamp.authentication', {
        method: this.getAuthMethodLabel(
          signature.authenticationMethod as SignatureAuthMethod,
          locale,
        ),
      }),
    ];
  }

  public getSignatureMetadata(
    signature: SignatureInfo,
  ): Record<string, unknown> {
    return {
      name: signature.name,
      email: signature.email,
      signedAt: signature.signedAt.toISOString(),
      authenticationMethod: signature.authenticationMethod,
      ...(signature.additionalInfo && { ...signature.additionalInfo }),
    };
  }

  public getAuthMethodLabel(
    authMethod: SignatureAuthMethod,
    locale: Locale = defaultLocale,
  ): string {
    return this.i18n.t(
      locale,
      AUTH_METHOD_KEYS[authMethod] ?? 'pdf.authMethods.unknown',
    );
  }
}
