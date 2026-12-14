import type { Locale } from "@doc-era/i18n";
import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CustomersQueryParams = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  isActive?: boolean;
};

export type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  isActive: boolean;
  /** Language of this customer's emails and portal; null = the organization's default. */
  language: Locale | null;
  metadata: Record<string, unknown>;
  folderId?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Matches the API's list response: the paging fields sit next to `data`. */
type CustomersListResponse = {
  data: Customer[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export const useCustomersListQuery = (
  organizationId: string,
  params: CustomersQueryParams = {}
) => {
  const axios = useAxios();

  return useQuery<CustomersListResponse, Error>({
    queryKey: ["customers", "list", organizationId, params],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers`,
        { params }
      );
      return response.data;
    },
    enabled: !!organizationId,
  });
};

