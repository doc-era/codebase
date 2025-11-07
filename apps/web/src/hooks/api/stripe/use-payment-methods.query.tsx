import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { PaymentMethodsResponse } from "@/types/payment-method";

export function usePaymentMethodsQuery(organizationId: string) {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", organizationId, "payment-methods"],
    queryFn: async () => {
      const response = await axios.get<PaymentMethodsResponse>(
        `/organizations/${organizationId}/subscription/payment-methods`
      );
      return response.data;
    },
  });
}

