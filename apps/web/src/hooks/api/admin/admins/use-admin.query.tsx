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
};

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  permissionSets: AdminPermissionSet[];
};

export const useAdminQuery = (id: string, enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<Admin, Error>({
    queryKey: ["admin", "admins", id],
    queryFn: async () => {
      const response = await axios.get(`/admin/admins/${id}`);
      return response.data;
    },
    enabled: enabled && !!id,
  });
};
