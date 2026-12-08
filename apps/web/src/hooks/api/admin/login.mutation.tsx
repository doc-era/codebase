import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { startAdminSession } from "@/lib/session";

type LoginData = {
  email: string;
  password: string;
};

type LoginResponse = {
  admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
  accessToken: string;
};

export const useAdminLoginMutation = () => {
  const axios = useAdminAxios();

  return useMutation<LoginResponse, Error, LoginData>({
    mutationFn: async (data: LoginData) => {
      const response = await axios.post("/admin/auth/login", data);
      return response.data;
    },
    onSuccess: (data) => {
      // Admin session is stored separately from the user session
      startAdminSession(data.accessToken, data.admin);
      // Redirect to admin dashboard
      window.location.href = "/admin/dashboard";
    },
  });
};
