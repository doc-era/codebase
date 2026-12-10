import {
  defaultLocale,
  getMessages,
  isLocale,
  Locale,
  MessageKey,
  Messages,
} from '@doc-era/i18n';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IntlMessageFormat } from 'intl-messageformat';
import type { Transaction } from 'sequelize';
import User from '../../database/models/user.model';
import Organization from '../../database/models/organization.model';
import Customer from '../../database/models/customer.model';
import SignatureRequestSigner from '../../database/models/signature-request-signer.model';
import SignatureRequest from '../../database/models/signature-request.model';

export const I18N_MESSAGES = 'I18N_MESSAGES';
export type MessagesProvider = (locale: Locale) => Messages;
export const defaultMessagesProvider: MessagesProvider = getMessages;

@Injectable()
export class I18nService {
  private readonly logger = new Logger(I18nService.name);
  private readonly formats = new Map<string, IntlMessageFormat>();
  /** locale:key pairs already warned about (bounded so bad input cannot grow it forever). */
  private readonly warned = new Set<string>();
  private static readonly MAX_WARNED = 1000;

  constructor(
    @Inject(I18N_MESSAGES) private readonly messages: MessagesProvider,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(Customer) private readonly customerModel: typeof Customer,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
  ) {}

  private lookup(locale: Locale, key: string): string | undefined {
    let node: unknown = this.messages(locale);
    for (const part of key.split('.')) {
      if (node === null || typeof node !== 'object') return undefined;
      node = (node as Record<string, unknown>)[part];
    }
    return typeof node === 'string' ? node : undefined;
  }

  private warnOnce(cacheKey: string, message: string): void {
    if (this.warned.has(cacheKey)) return;
    if (this.warned.size < I18nService.MAX_WARNED) this.warned.add(cacheKey);
    this.logger.warn(message);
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
        this.warnOnce(cacheKey, `Missing translation: ${cacheKey}`);
        return key;
      }
      try {
        format = new IntlMessageFormat(raw, locale);
      } catch (error) {
        this.warnOnce(
          cacheKey,
          `Invalid message ${cacheKey}: ${(error as Error).message}`,
        );
        return key;
      }
      this.formats.set(cacheKey, format);
    }
    try {
      return String(format.format(params as any));
    } catch (error) {
      this.warnOnce(
        cacheKey,
        `Cannot format ${cacheKey}: ${(error as Error).message}`,
      );
      return key;
    }
  }

  /** Language of a user (UI, notifications, emails to them). */
  async localeForUser(
    userId: string,
    transaction?: Transaction,
  ): Promise<Locale> {
    const user = await this.userModel.findByPk(userId, {
      attributes: ['id', 'language'],
      transaction,
    });
    return isLocale(user?.language) ? user.language : defaultLocale;
  }

  /** Default language of an organization (content for its customers/signers). */
  async localeForOrganization(
    organizationId: string,
    transaction?: Transaction,
  ): Promise<Locale> {
    const organization = await this.organizationModel.findByPk(organizationId, {
      attributes: ['id', 'defaultLanguage'],
      transaction,
    });
    return isLocale(organization?.defaultLanguage)
      ? organization.defaultLanguage
      : defaultLocale;
  }

  /** Customer's own language, else the organization default. */
  async localeForCustomer(
    customerId: string,
    transaction?: Transaction,
  ): Promise<Locale> {
    const customer = await this.customerModel.findByPk(customerId, {
      attributes: ['id', 'organizationId', 'language'],
      transaction,
    });
    if (!customer) return defaultLocale;
    if (isLocale(customer.language)) return customer.language;
    return this.localeForOrganization(customer.organizationId, transaction);
  }

  /** Signer's own language, else the default of the request's organization. */
  async localeForSigner(
    signerId: string,
    transaction?: Transaction,
  ): Promise<Locale> {
    const signer = await this.signerModel.findByPk(signerId, {
      attributes: ['id', 'language', 'signatureRequestId'],
      include: [
        { model: SignatureRequest, attributes: ['id', 'organizationId'] },
      ],
      transaction,
    });
    if (!signer) return defaultLocale;
    if (isLocale(signer.language)) return signer.language;
    if (!signer.signatureRequest) return defaultLocale;
    return this.localeForOrganization(
      signer.signatureRequest.organizationId,
      transaction,
    );
  }
}
