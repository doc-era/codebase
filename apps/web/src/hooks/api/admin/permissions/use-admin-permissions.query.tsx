import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

export const useAdminPermissionsQuery = (enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<string[], Error>({
    queryKey: ["admin", "permissions"],
    queryFn: async () => {
      const response = await axios.get("/admin/auth/permissions");
      return response.data.permissions || [];
    },
    enabled,
    retry: 2,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
};
