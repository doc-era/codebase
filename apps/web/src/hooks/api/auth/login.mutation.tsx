import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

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
};

export const useLoginMutation = () => {
  const axios = useAxios();

  return useMutation<LoginResponse, Error, LoginData>({
    mutationFn: async (data: LoginData) => {
      const response = await axios.post("/auth/login", data);
      return response.data;
    },
    onSuccess: (data) => {
      // Store token in localStorage
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("user", JSON.stringify(data.user));
      // Redirect to dashboard
      window.location.href = "/dashboard";
    },
  });
};
