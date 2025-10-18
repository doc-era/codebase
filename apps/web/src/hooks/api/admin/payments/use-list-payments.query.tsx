import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Payment, ListPaymentsParams } from "@/types/subscription";

interface ListPaymentsResponse {
  data: Payment[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function useListPaymentsQuery(params?: ListPaymentsParams) {
  const adminAxios = useAdminAxios();

  return useQuery({
    queryKey: ["admin", "payments", "list", params],
    queryFn: async () => {
      const { data } = await adminAxios.get<ListPaymentsResponse>(
        "/admin/payments",
        { params }
      );
      return data;
    },
  });
}
