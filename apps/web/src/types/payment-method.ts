export interface PaymentMethod {
  id: string;
  type: string;
  card: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  };
  isDefault: boolean;
}

export interface PaymentMethodsResponse {
  paymentMethods: PaymentMethod[];
  defaultPaymentMethodId: string | null;
}

export interface AddPaymentMethodResponse {
  paymentMethod: {
    id: string;
    type: string;
    card: {
      brand: string;
      last4: string;
      exp_month: number;
      exp_year: number;
    };
  };
  isDefault: boolean;
}

export interface SetDefaultPaymentMethodResponse {
  success: boolean;
  paymentMethodId: string;
}

export interface RemovePaymentMethodResponse {
  success: boolean;
  paymentMethodId: string;
}
