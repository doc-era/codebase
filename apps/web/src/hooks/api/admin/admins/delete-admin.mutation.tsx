import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

export const useDeleteAdminMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await axios.delete(`/admin/admins/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Administrador excluído com sucesso!");
      router.push("/admin/dashboard/admins");
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Erro ao excluir administrador"
      );
    },
  });
};
