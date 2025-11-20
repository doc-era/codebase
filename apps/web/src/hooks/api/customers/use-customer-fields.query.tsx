import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerFieldType =
  | "text"
  | "number"
  | "date"
  | "boolean"
  | "select"
  | "multi_select";

export type CustomerField = {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  type: CustomerFieldType;
  options: string[] | null;
  validationRules: Record<string, unknown> | null;
  displayOrder: number;
  isRequired: boolean;
  defaultValue: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type CustomerFieldsResponse = {
  data: CustomerField[];
};

export const useCustomerFieldsQuery = (
  organizationId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<CustomerFieldsResponse, Error>({
    queryKey: ["customers", "fields", organizationId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/fields`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};

