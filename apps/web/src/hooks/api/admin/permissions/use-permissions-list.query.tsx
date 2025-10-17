import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

type AdminPermission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

export const usePermissionsListQuery = (enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<AdminPermission[], Error>({
    queryKey: ["admin", "permissions", "list"],
    queryFn: async () => {
      const response = await axios.get("/admin/permissions");
      return response.data;
    },
    enabled,
    staleTime: 15 * 60 * 1000, // 15 minutes
  });
};
