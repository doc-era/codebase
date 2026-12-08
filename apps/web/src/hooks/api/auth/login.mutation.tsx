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
      // The API set the session cookie; store the user and drop any data cached for a previous user
      startSession(data.user);
      // Organizations will be handled in the component
    },
  });
};
