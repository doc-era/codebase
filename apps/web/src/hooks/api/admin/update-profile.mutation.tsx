import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { toast } from "sonner";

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
        if (typeof window !== "undefined") {
          const currentAdmin = localStorage.getItem("admin");
          if (currentAdmin) {
            const adminData = JSON.parse(currentAdmin);
            const updatedAdmin = {
              ...adminData,
              firstName: data.firstName,
              lastName: data.lastName,
              email: data.email,
            };
            localStorage.setItem("admin", JSON.stringify(updatedAdmin));
          }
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
