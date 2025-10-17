import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type RegisterData = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  invitationToken?: string;
};

type RegisterResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: string;
  invitedOrganization?: {
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  };
};

export const useRegisterMutation = () => {
  const axios = useAxios();

  return useMutation<RegisterResponse, Error, RegisterData>({
    mutationFn: async (data: RegisterData) => {
      const response = await axios.post("/auth/register", data);
      return response.data;
    },
    // Removed automatic redirect - will show verification message instead
  });
};
