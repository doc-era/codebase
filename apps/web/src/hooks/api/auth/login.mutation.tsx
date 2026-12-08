import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";
import { startSession } from "@/lib/session";

type LoginData = {
  email: string;
  password: string;
};

type LoginResponse = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
  accessToken: string;
  organizations: Array<{
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  }>;
};

export const useLoginMutation = () => {
  const axios = usePublicAxios();

  return useMutation<LoginResponse, Error, LoginData>({
    mutationFn: async (data: LoginData) => {
      const response = await axios.post("/auth/login", data);
      return response.data;
    },
    onSuccess: (data) => {
      // Store the session and drop any data cached for a previous user
      startSession(data.accessToken, data.user);
      // Organizations will be handled in the component
    },
  });
};
