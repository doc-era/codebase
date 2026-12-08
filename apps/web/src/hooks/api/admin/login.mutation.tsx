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
};

export const useAdminLoginMutation = () => {
  const axios = useAdminAxios();

  return useMutation<LoginResponse, Error, LoginData>({
    mutationFn: async (data: LoginData) => {
      const response = await axios.post("/admin/auth/login", data);
      return response.data;
    },
    onSuccess: (data) => {
      // The API set the admin session cookie (separate from the user one)
      startAdminSession(data.admin);
      // Redirect to admin dashboard
      window.location.href = "/admin/dashboard";
    },
  });
};
