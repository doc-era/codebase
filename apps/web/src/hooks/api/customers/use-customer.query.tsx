import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { Customer } from "./use-customers-list.query";

export const useCustomerQuery = (
  organizationId: string,
  customerId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<Customer, Error>({
    queryKey: ["customers", organizationId, customerId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/${customerId}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!customerId,
  });
};
