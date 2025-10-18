import { Product } from "./product";

export type SubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "canceled"
  | "paused";
export type PaymentProvider = "pagarme" | "stripe" | null;
export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded"
  | "canceled";

export interface Subscription {
  id: string;
  organizationId: string;
  status: SubscriptionStatus;
  paymentProvider: PaymentProvider;
  providerSubscriptionId: string | null;
  stripeCustomerId?: string | null;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  products?: ProductWithSubscriptionData[];
  subscriptionProducts?: SubscriptionProduct[];
  organization?: {
    id: string;
    name: string;
    isActive: boolean;
  };
  payments?: Payment[];
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionProduct {
  id: string;
  subscriptionId: string;
  productId: string;
  product?: Product;
  quantity: number;
  addedAt: string;
  removedAt: string | null;
}

// Tipo para quando o produto vem diretamente do Sequelize com BelongsToMany
export interface ProductWithSubscriptionData extends Product {
  SubscriptionProduct: {
    id: string;
    quantity: number;
    addedAt: string;
  };
}

export interface Payment {
  id: string;
  subscriptionId: string;
  paymentProvider: string;
  providerPaymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  paidAt: string | null;
  periodStart: string;
  periodEnd: string;
  metadata?: Record<string, unknown>;
  subscription?: Subscription;
  createdAt: string;
  updatedAt: string;
}

export interface ListSubscriptionsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: SubscriptionStatus;
  paymentProvider?: PaymentProvider;
}

export interface ListPaymentsParams {
  page?: number;
  limit?: number;
  status?: PaymentStatus;
  subscriptionId?: string;
  paymentProvider?: PaymentProvider;
}

export interface UpdateSubscriptionDto {
  status?: SubscriptionStatus;
  paymentProvider?: PaymentProvider;
  providerSubscriptionId?: string;
  trialEndsAt?: string;
  currentPeriodEnd?: string;
  canceledAt?: string;
}

export interface AddProductDto {
  productId: string;
  quantity?: number;
}
