import SubscriptionProduct, {
  SubscriptionProductAttributes,
} from '../../src/database/models/subscription-product.model';

export const buildSubscriptionProduct = ({
  data,
}: {
  data?: Partial<SubscriptionProductAttributes>;
}) => {
  return SubscriptionProduct.build({
    id: data?.id,
    subscriptionId: data?.subscriptionId!,
    productId: data?.productId!,
    quantity: data?.quantity || 1,
    addedAt: data?.addedAt || new Date(),
    removedAt: data?.removedAt || null,
  });
};

export const createSubscriptionProduct = async ({
  subscriptionId,
  productId,
  data,
}: {
  subscriptionId: string;
  productId: string;
  data?: Partial<SubscriptionProductAttributes>;
}): Promise<SubscriptionProduct> => {
  return await buildSubscriptionProduct({
    data: {
      subscriptionId,
      productId,
      ...data,
    },
  }).save();
};
