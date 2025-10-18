import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { UpdateProductDto, Product } from "@/types/product";

type UpdateProductParams = {
  id: string;
  data: UpdateProductDto;
};

export const useUpdateProductMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<{ product: Product }, Error, UpdateProductParams>({
    mutationFn: async ({ id, data }) => {
      const response = await axios.put(`/admin/products/${id}`, data);
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      queryClient.invalidateQueries({
        queryKey: ["admin", "products", variables.id],
      });
      toast.success("Produto atualizado com sucesso!");
      router.push("/admin/dashboard/products");
    },
    onError: (error: unknown) => {
      toast.error(
        (error as AxiosError<{ message: string }>)?.response?.data?.message ||
          "Erro ao atualizar produto"
      );
    },
  });
};
