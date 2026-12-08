import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { toast } from "sonner";
import { getStoredAdmin, setStoredAdmin } from "@/lib/session";

type UpdateAdminProfileData = {
  firstName?: string;
  lastName?: string;
  email?: string;
};

type UpdateAdminProfileResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  updatedAt: string;
};

export const useUpdateAdminProfileMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateAdminProfileResponse, Error, UpdateAdminProfileData>(
    {
      mutationFn: async (data: UpdateAdminProfileData) => {
        const response = await axios.patch("/admin/auth/profile", data);
        return response.data;
      },
      onSuccess: (data) => {
        // Update the profile query cache
        queryClient.invalidateQueries({ queryKey: ["admin", "profile"] });

        // Update localStorage with new admin data
        const currentAdmin = getStoredAdmin();
        if (currentAdmin) {
          setStoredAdmin({
            ...currentAdmin,
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
          });
        }

        toast.success("Perfil atualizado com sucesso");
      },
      onError: (error: unknown) => {
        const message =
          (error as { response?: { data?: { message?: string } } }).response
            ?.data?.message || "Erro ao atualizar perfil";
        toast.error(message);
      },
    }
  );
};
