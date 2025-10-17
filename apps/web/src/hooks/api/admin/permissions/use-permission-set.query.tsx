import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

type AdminPermission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

type PermissionSet = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  permissions: AdminPermission[];
  admins: Admin[];
  createdAt: string;
  updatedAt: string;
};

export const usePermissionSetQuery = (id: string, enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<PermissionSet, Error>({
    queryKey: ["admin", "permission-sets", id],
    queryFn: async () => {
      const response = await axios.get(`/admin/permission-sets/${id}`);
      return response.data;
    },
    enabled: enabled && !!id,
  });
};
