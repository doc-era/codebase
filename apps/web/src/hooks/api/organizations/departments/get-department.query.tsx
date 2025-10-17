import { useQuery } from "@tanstack/react-query";
import { DepartmentWithMembers } from "@/types/department";
import { useAxios } from "@/hooks/api/useAxios";

interface UseGetDepartmentQueryProps {
  organizationId: string;
  departmentId: string;
  enabled?: boolean;
}

export const useGetDepartmentQuery = ({
  organizationId,
  departmentId,
  enabled = true,
}: UseGetDepartmentQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["departments", "get", organizationId, departmentId],
    queryFn: async () => {
      const response = await axios.get<DepartmentWithMembers>(
        `/organizations/${organizationId}/departments/${departmentId}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!departmentId,
  });
};
