import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type RegisterData = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

type RegisterResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: string;
};

export const useRegisterMutation = () => {
  const axios = useAxios();

  return useMutation<RegisterResponse, Error, RegisterData>({
    mutationFn: async (data: RegisterData) => {
      const response = await axios.post("/auth/register", data);
      return response.data;
    },
    onSuccess: () => {
      // Redirect to login page after successful registration
      window.location.href = "/auth/login";
    },
  });
};
