import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import Product from '../../src/database/models/product.model';
import { PaymentProvider } from '../../src/database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../src/database/enums/SubscriptionStatus';
import { createDocument } from '../factories/document.factory';
import { createDocumentVersion } from '../factories/documentVersion.factory';
import { createOrganization } from '../factories/organization.factory';
import { seedDefaultProducts } from '../factories/product.factory';
import { createStorageFile } from '../factories/storageFile.factory';
import { createSubscription } from '../factories/subscription.factory';
import { createSubscriptionProduct } from '../factories/subscriptionProduct.factory';
import { createUser } from '../factories/user.factory';

/**
 * An S3 client stand-in that serves the given objects by key, as streams
 * (what `GetFileUseCase.downloadToTempFile` pipes to disk). Unknown keys fail
 * like S3 does.
 */
export const createInMemoryS3 = () => {
  const objects = new Map<string, Buffer>();
  const send = jest.fn(async (command: unknown) => {
    if (!(command instanceof GetObjectCommand)) {
      throw new Error('Only GetObjectCommand is supported by this stub');
    }
    const body = objects.get(command.input.Key!);
    if (!body) {
      throw Object.assign(new Error('The specified key does not exist.'), {
        name: 'NoSuchKey',
      });
    }
    return { Body: Readable.from(body) };
  });

  return {
    client: { send },
    put: (key: string, body: Buffer) => objects.set(key, body),
  };
};

/** A Stripe client stand-in with only what OCR metering uses. */
export const createStripeMeterStub = () => ({
  billing: {
    meterEvents: {
      create: jest.fn(async (_params: Record<string, any>) => ({
        identifier: `mev_${randomUUID()}`,
      })),
    },
  },
});

type OcrScenarioOptions = {
  /** Whether the org has the document-intelligence product. Default true. */
  intelligence?: boolean;
  /**
   * Subscription billed through Stripe (with a customer id). Default true.
   * false: the free trial every registration starts with (status trial, no
   * payment provider, trial dates as the billing period: started yesterday,
   * 30 days long).
   */
  stripe?: boolean;
  /** With `stripe: false`: the trial ended yesterday (read-only org). */
  trialExpired?: boolean;
  /** No subscription at all. */
  noSubscription?: boolean;
  mimeType?: string;
  originalFilename?: string;
};

/**
 * An organization with a Stripe subscription (current period set) that
 * includes document intelligence, and one document with one version whose
 * file is stored under a unique key.
 */
export const createOcrScenario = async (options: OcrScenarioOptions = {}) => {
  const {
    intelligence = true,
    stripe = true,
    noSubscription = false,
    trialExpired = false,
    mimeType = 'application/pdf',
    originalFilename = 'contrato.pdf',
  } = options;

  await seedDefaultProducts();

  const organization = await createOrganization();
  const user = await createUser();

  const periodStart = new Date('2026-12-01T00:00:00Z');
  const periodEnd = new Date('2027-01-01T00:00:00Z');
  const stripeCustomerId = `cus_${randomUUID().slice(0, 8)}`;
  const DAY = 24 * 3600 * 1000;
  // At noon UTC, so the trial dates read back as the same calendar day in
  // any timezone the DATEONLY billing-period columns are written in
  const noonToday = new Date(
    new Date().toISOString().slice(0, 10) + 'T12:00:00Z',
  );
  const trialStartsAt = new Date(
    noonToday.getTime() - (trialExpired ? 31 : 1) * DAY,
  );
  const trialEndsAt = new Date(trialStartsAt.getTime() + 30 * DAY);

  const subscription = noSubscription
    ? null
    : await createSubscription({
        data: {
          organizationId: organization.id,
          ...(stripe
            ? {
                status: SubscriptionStatus.ACTIVE,
                paymentProvider: PaymentProvider.STRIPE,
                stripeCustomerId,
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
              }
            : {
                status: SubscriptionStatus.TRIAL,
                paymentProvider: null,
                stripeCustomerId: null,
                trialStartsAt: trialStartsAt,
                trialEndsAt: trialEndsAt,
              }),
        },
      });

  if (subscription && intelligence) {
    const product = await Product.findOne({
      where: { slug: 'document-intelligence' },
    });
    await createSubscriptionProduct({
      subscriptionId: subscription.id,
      productId: product!.id,
    });
  }

  const document = await createDocument({
    data: { organizationId: organization.id, createdByUserId: user.id },
  });
  const storageFile = await createStorageFile({
    data: {
      organizationId: organization.id,
      mimeType,
      originalFilename,
      key: `documents/${organization.id}/${randomUUID()}-${originalFilename}`,
    },
  });
  const version = await createDocumentVersion({
    data: {
      documentId: document.id,
      storageFileId: storageFile.id,
      uploadedByUserId: user.id,
    },
  });

  return {
    organization,
    user,
    subscription,
    stripeCustomerId,
    periodStart,
    periodEnd,
    trialStartsAt,
    trialEndsAt,
    document,
    storageFile,
    version,
    mimeType,
  };
};
