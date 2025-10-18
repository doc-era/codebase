import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Payment } from "@/types/subscription";

export function useGetPaymentQuery(paymentId?: string) {
  const adminAxios = useAdminAxios();

  return useQuery({
    queryKey: ["admin", "payments", "detail", paymentId],
    queryFn: async () => {
      const { data } = await adminAxios.get<Payment>(
        `/admin/payments/${paymentId}`
      );
      return data;
    },
    enabled: !!paymentId,
  });
}
