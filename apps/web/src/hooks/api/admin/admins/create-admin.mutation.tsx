import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateAdminData = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  isActive?: boolean;
  permissionSetIds?: string[];
};

type AdminResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  permissionSets: {
    id: string;
    name: string;
    description: string;
  }[];
  createdAt: string;
};

export const useCreateAdminMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<AdminResponse, Error, CreateAdminData>({
    mutationFn: async (data) => {
      const response = await axios.post("/admin/admins", data);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      toast.success("Administrador criado com sucesso!");
      router.push(`/admin/dashboard/admins/${data.id}`);
    },
    onError: (error: unknown) => {
      toast.error(
        (error as AxiosError<{ message: string }>)?.response?.data?.message ||
          "Erro ao criar administrador"
      );
    },
  });
};
