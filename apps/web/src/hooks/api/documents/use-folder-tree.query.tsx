import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { TreeNode } from "@/types/document";

interface UseFolderTreeQueryProps {
  organizationId: string;
  enabled?: boolean;
}

export const buildFolderTreeQueryKey = (organizationId: string) => {
  return ["organizations", organizationId, "folders", "tree"];
};

export const useFolderTreeQuery = ({
  organizationId,
  enabled = true,
}: UseFolderTreeQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildFolderTreeQueryKey(organizationId),
    queryFn: async () => {
      const response = await axios.get<TreeNode[]>(
        `/organizations/${organizationId}/folders/tree`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};
