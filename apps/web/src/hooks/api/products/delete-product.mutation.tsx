import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";

export type DeleteProductResponse = {
  success: boolean;
  deletedFiles: number;
};

export function useDeleteProduct() {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (productId: string): Promise<DeleteProductResponse> => {
      const response = await axios.delete(`/products/${productId}`);
      return response.data;
    },
    onSuccess: (data, productId) => {
      // Invalidate and remove product queries
      queryClient.removeQueries({ queryKey: ["product", productId] });
      queryClient.invalidateQueries({ queryKey: ["products"] });

      toast.success("Produto excluído com sucesso", {
        description: `${data.deletedFiles} arquivo(s) removido(s)`,
      });

      // Navigate back to dashboard
      router.push("/dashboard");
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      const errorMessage =
        error?.response?.data?.message || "Erro ao excluir produto";
      toast.error("Erro ao excluir produto", {
        description: errorMessage,
      });
    },
  });
}
