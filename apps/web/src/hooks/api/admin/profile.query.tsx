import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";

type AdminProfile = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const useAdminProfileQuery = (enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<AdminProfile, Error>({
    queryKey: ["admin", "profile"],
    queryFn: async () => {
      const response = await axios.get("/admin/auth/profile");
      return response.data;
    },
    enabled,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
