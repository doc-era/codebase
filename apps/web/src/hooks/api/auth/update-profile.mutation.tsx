import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";

type UpdateProfileData = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  cpf?: string;
};

type UpdateProfileResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  cpf: string | null;
  isActive: boolean;
  updatedAt: string;
};

export const useUpdateProfileMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateProfileResponse, Error, UpdateProfileData>({
    mutationFn: async (data: UpdateProfileData) => {
      const response = await axios.patch("/auth/profile", data);
      return response.data;
    },
    onSuccess: (data) => {
      // Update the profile query cache
      queryClient.invalidateQueries({ queryKey: ["profile"] });

      // Update localStorage with new user data
      if (typeof window !== "undefined") {
        const currentUser = localStorage.getItem("user");
        if (currentUser) {
          const userData = JSON.parse(currentUser);
          const updatedUser = {
            ...userData,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
            cpf: data.cpf,
          };
          localStorage.setItem("user", JSON.stringify(updatedUser));
        }
      }

      toast.success("Perfil atualizado com sucesso");
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Erro ao atualizar perfil";
      toast.error(message);
    },
  });
};
