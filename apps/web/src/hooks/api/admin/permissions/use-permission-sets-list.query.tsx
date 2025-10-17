import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

type AdminPermission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type AdminPermissionSet = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  permissions: AdminPermission[];
  createdAt: string;
  updatedAt: string;
};

export const usePermissionSetsListQuery = (enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<AdminPermissionSet[], Error>({
    queryKey: ["admin", "permission-sets", "list"],
    queryFn: async () => {
      const response = await axios.get("/admin/permission-sets");
      return response.data;
    },
    enabled,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
