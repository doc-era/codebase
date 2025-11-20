import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface ReorderCustomerFieldsData {
  fieldOrders: Array<{ fieldId: string; displayOrder: number }>;
}

interface UseReorderCustomerFieldsMutationProps {
  organizationId: string;
}

export const useReorderCustomerFieldsMutation = ({
  organizationId,
}: UseReorderCustomerFieldsMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, AxiosError<{ message?: string }>, ReorderCustomerFieldsData>({
    mutationFn: async (data: ReorderCustomerFieldsData) => {
      await axios.put(
        `/organizations/${organizationId}/customers/fields/reorder`,
        data
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "fields", organizationId],
      });
      toast.success("Ordem dos campos atualizada com sucesso!");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao reordenar campos");
    },
  });
};

