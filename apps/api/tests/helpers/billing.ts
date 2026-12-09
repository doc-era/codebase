import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import Product, {
  ProductAttributes,
} from '../../src/database/models/product.model';
import Subscription, {
  SubscriptionAttributes,
} from '../../src/database/models/subscription.model';
import SubscriptionProduct from '../../src/database/models/subscription-product.model';
import { OrganizationAttributes } from '../../src/database/models/organization.model';
import { PaymentProvider } from '../../src/database/enums/PaymentProvider';
import { createOrganization } from '../factories/organization.factory';
import { createSubscription } from '../factories/subscription.factory';
import { createSubscriptionProduct } from '../factories/subscriptionProduct.factory';

/**
 * Helpers for billing specs. Products are a global table (unique slug) shared
 * with every other spec running in parallel, so these always create products
 * with unique slugs and Stripe ids unless a fixed slug is required.
 */

export const uniqueId = (prefix: string) =>
  `${prefix}_${randomUUID().replace(/-/g, '')}`;

export const createBillingProduct = (
  data: Partial<ProductAttributes> = {},
): Promise<Product> => {
  const key = randomUUID().slice(0, 8);
  return Product.create({
    name: `Produto ${key}`,
    description: 'Produto de teste',
    slug: `test-product-${key}`,
    price: 50,
    currency: 'BRL',
    isAvailable: true,
    stripeProductId: uniqueId('prod'),
    stripePriceId: uniqueId('price'),
    storageMeteredPriceId: null,
    ...data,
  });
};

/**
 * Product with a fixed slug (feature gates look products up by slug).
 * Safe when several spec files create it concurrently. The migrations seed
 * the catalog products without Stripe ids, so a seeded product gets them
 * here (once; the conditional update keeps concurrent callers consistent).
 */
export const findOrCreateProductBySlug = async (
  slug: string,
  data: Partial<ProductAttributes> = {},
): Promise<Product> => {
  const existing = await Product.findOne({ where: { slug } });
  if (existing) {
    if (existing.stripePriceId) return existing;
    await Product.update(
      { stripeProductId: uniqueId('prod'), stripePriceId: uniqueId('price') },
      { where: { id: existing.id, stripePriceId: null } },
    );
    return existing.reload();
  }
  try {
    return await createBillingProduct({ ...data, slug });
  } catch (error) {
    const winner = await Product.findOne({ where: { slug } });
    if (!winner) throw error;
    return winner;
  }
};

/** Organization + local subscription (+ active product links). */
export const createOrgWithSubscription = async ({
  subscription = {},
  products = [],
  organization = {},
}: {
  subscription?: Partial<SubscriptionAttributes>;
  products?: Product[];
  organization?: Partial<OrganizationAttributes>;
} = {}) => {
  const org = await createOrganization({ data: organization });
  const sub = await createSubscription({
    data: { organizationId: org.id, ...subscription },
  });
  for (const product of products) {
    await createSubscriptionProduct({
      subscriptionId: sub.id,
      productId: product.id,
    });
  }
  return { organization: org, subscription: sub };
};

/** Shortcut: subscription already linked to a Stripe subscription. */
export const stripeLinkedSubscription = (
  data: Partial<SubscriptionAttributes> = {},
): Partial<SubscriptionAttributes> => ({
  paymentProvider: PaymentProvider.STRIPE,
  providerSubscriptionId: uniqueId('sub'),
  stripeCustomerId: uniqueId('cus'),
  ...data,
});

/** Active (not removed) product ids linked to a subscription. */
export const activeProductIds = async (subscriptionId: string) =>
  (
    await SubscriptionProduct.findAll({
      where: { subscriptionId, removedAt: null },
      order: [['productId', 'ASC']],
    })
  ).map((link) => link.productId);

/** Current row as a plain object (readable jest diffs). */
export const reloadSubscription = async (id: string) =>
  (await Subscription.findByPk(id))?.get({ plain: true }) ?? null;

type ItemSpec = {
  priceId: string;
  metered?: boolean;
  quantity?: number;
};

/** Minimal Stripe.Subscription as the SDK returns it (API 2025-09-30). */
export const buildStripeSubscription = ({
  id = uniqueId('sub'),
  status = 'active',
  items = [],
  periodStart = 1_767_225_600, // 2026-01-01T00:00:00Z
  periodEnd = 1_769_904_000, // 2026-02-01T00:00:00Z
  ...rest
}: {
  id?: string;
  status?: Stripe.Subscription.Status;
  items?: ItemSpec[];
  periodStart?: number;
  periodEnd?: number;
} & Record<string, unknown> = {}): Stripe.Subscription =>
  ({
    id,
    object: 'subscription',
    status,
    cancel_at_period_end: false,
    canceled_at: null,
    trial_end: null,
    items: {
      object: 'list',
      data: items.map((item) => ({
        id: uniqueId('si'),
        object: 'subscription_item',
        quantity: item.metered ? undefined : (item.quantity ?? 1),
        current_period_start: periodStart,
        current_period_end: periodEnd,
        price: {
          id: item.priceId,
          object: 'price',
          recurring: {
            interval: 'month',
            usage_type: item.metered ? 'metered' : 'licensed',
          },
        },
      })),
    },
    ...rest,
  }) as unknown as Stripe.Subscription;

/** Stripe SDK error, as thrown by the client (no network involved). */
export const stripeError = (
  type: 'card_error' | 'invalid_request_error' | 'api_connection_error',
  message: string,
  code?: string,
) => {
  const raw = { type, message, code } as Stripe.StripeRawError;
  switch (type) {
    case 'card_error':
      return new Stripe.errors.StripeCardError(raw);
    case 'invalid_request_error':
      return new Stripe.errors.StripeInvalidRequestError(raw);
    default:
      return new Stripe.errors.StripeConnectionError(raw);
  }
};
