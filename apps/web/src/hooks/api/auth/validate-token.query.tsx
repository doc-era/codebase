import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ValidateTokenResponse = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  };
};

export const useValidateTokenQuery = (
  token: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<ValidateTokenResponse, Error>({
    queryKey: ["validateToken", token],
    queryFn: async () => {
      const response = await axios.post("/auth/validate-token", { token });
      return response.data;
    },
    enabled: enabled && !!token,
    retry: false,
  });
};
