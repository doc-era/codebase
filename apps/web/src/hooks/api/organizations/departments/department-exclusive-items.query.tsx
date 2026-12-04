import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

export interface DepartmentExclusiveItem {
  type: "document" | "folder";
  id: string;
  name: string;
  inTrash: boolean;
}

/**
 * Documents and folders restricted to this department and no other. While any
 * exist the API refuses to delete the department (they would become visible to
 * the whole organization).
 */
export const useDepartmentExclusiveItemsQuery = ({
  organizationId,
  departmentId,
  enabled = true,
}: {
  organizationId: string;
  departmentId: string | undefined;
  enabled?: boolean;
}) => {
  const axios = useAxios();
  return useQuery({
    queryKey: ["departments", "exclusive-items", organizationId, departmentId],
    queryFn: async () => {
      const response = await axios.get<{ items: DepartmentExclusiveItem[]; total: number }>(
        `/organizations/${organizationId}/departments/${departmentId}/exclusive-items`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!departmentId,
    staleTime: 0,
  });
};
