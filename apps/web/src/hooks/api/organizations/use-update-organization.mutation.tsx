import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";

type UpdateOrganizationData = {
  name: string;
};

type UpdateOrganizationResponse = {
  id: string;
  name: string;
};

export const useUpdateOrganizationMutation = (orgId: string) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateOrganizationResponse, Error, UpdateOrganizationData>(
    {
      mutationFn: async (data: UpdateOrganizationData) => {
        const response = await axios.patch(`/organizations/${orgId}`, data);
        return response.data;
      },
      onSuccess: () => {
        toast.success("Organização atualizada com sucesso!");
      },
      onError: (error: any) => {
        toast.error(
          error.response?.data?.message || "Erro ao atualizar organização"
        );
      },
    }
  );
};
