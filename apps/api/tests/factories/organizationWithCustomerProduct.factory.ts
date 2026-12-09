import Organization, {
  OrganizationAttributes,
} from '../../src/database/models/organization.model';
import Product from '../../src/database/models/product.model';
import { uniqueTestSlug } from './organization.factory';
import { createSubscription } from './subscription.factory';
import { createSubscriptionProduct } from './subscriptionProduct.factory';
import { SubscriptionStatus } from '../../src/database/enums/SubscriptionStatus';

export const buildOrganizationWithCustomerProduct = ({
  data,
}: {
  data?: Partial<OrganizationAttributes>;
} = {}) => {
  return Organization.build({
    name: 'Test Organization',
    slug: uniqueTestSlug(),
    isActive: true,
    metadata: {},
    storageBytes: 0,
    lastStorageSyncAt: null,
    ...data,
  });
};

export const createOrganizationWithCustomerProduct = async ({
  data,
}: {
  data?: Partial<OrganizationAttributes>;
} = {}): Promise<Organization> => {
  const organization = await buildOrganizationWithCustomerProduct({
    data,
  }).save();

  // Ensure customer-management product exists
  let product = await Product.findOne({
    where: { slug: 'customer-management' },
  });

  if (!product) {
    try {
      product = await Product.create({
        name: 'Gestão de Clientes',
        description:
          'Sistema completo de gestão de clientes com campos dinâmicos e integração com documentos',
        slug: 'customer-management',
        price: 30.0,
        currency: 'BRL',
        isAvailable: true,
      });
    } catch (error) {
      product = await Product.findOne({
        where: { slug: 'customer-management' },
      });
      if (!product) {
        throw new Error('Failed to create customer-management product');
      }
    }
  }

  // Create subscription and add customer-management product
  const subscription = await createSubscription({
    data: {
      organizationId: organization.id,
      status: SubscriptionStatus.ACTIVE,
    },
  });

  await createSubscriptionProduct({
    subscriptionId: subscription.id,
    productId: product.id,
  });

  return organization;
};
