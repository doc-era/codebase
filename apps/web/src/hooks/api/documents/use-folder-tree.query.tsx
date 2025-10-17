import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { TreeNode } from "@/types/document";

interface UseFolderTreeQueryProps {
  organizationId: string;
  enabled?: boolean;
}

export const useFolderTreeQuery = ({
  organizationId,
  enabled = true,
}: UseFolderTreeQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", organizationId, "folders", "tree"],
    queryFn: async () => {
      const response = await axios.get<TreeNode[]>(
        `/organizations/${organizationId}/folders/tree`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};
