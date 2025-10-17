import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";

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
      // Store admin token in localStorage (separate from user token)
      localStorage.setItem("adminAccessToken", data.accessToken);
      localStorage.setItem("admin", JSON.stringify(data.admin));
      // Redirect to admin dashboard
      window.location.href = "/admin/dashboard";
    },
  });
};
