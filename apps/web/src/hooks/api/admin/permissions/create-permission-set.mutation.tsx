import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreatePermissionSetData = {
  name: string;
  description: string;
  isActive?: boolean;
};

type PermissionSetResponse = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
};

export const useCreatePermissionSetMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<PermissionSetResponse, Error, CreatePermissionSetData>({
    mutationFn: async (data) => {
      const response = await axios.post("/admin/permission-sets", data);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "permission-sets"] });
      toast.success("Conjunto de permissões criado com sucesso!");
      router.push(`/admin/dashboard/permission-sets/${data.id}`);
    },
    onError: (error: unknown) => {
      toast.error(
        (error as AxiosError<{ message: string }>)?.response?.data?.message ||
          "Erro ao criar conjunto de permissões"
      );
    },
  });
};
