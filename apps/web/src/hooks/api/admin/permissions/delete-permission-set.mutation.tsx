import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

export const useDeletePermissionSetMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await axios.delete(`/admin/permission-sets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "permission-sets"] });
      toast.success("Conjunto excluído com sucesso!");
      router.push("/admin/dashboard/permission-sets");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Erro ao excluir conjunto");
    },
  });
};
