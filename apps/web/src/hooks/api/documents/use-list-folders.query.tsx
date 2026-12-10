import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import type { ContentCreator } from "@/lib/content-creator";

interface Department {
  id: string;
  name: string;
}

interface Folder {
  id: string;
  name: string;
  description?: string;
  parentFolderId?: string;
  departments: Department[];
  createdBy: ContentCreator | null;
  createdAt: string;
  updatedAt: string;
}

interface DocumentItem {
  id: string;
  name: string;
  description?: string;
  folderId?: string;
  departments: Department[];
  latestVersion: {
    id: string;
    versionNumber: number;
    storageFile: {
      id: string;
      originalName: string;
      mimeType: string;
      size: number;
    };
    createdAt: string;
  } | null;
  createdBy: ContentCreator | null;
  createdAt: string;
  updatedAt: string;
}

interface ListFoldersResponse {
  folders: Folder[];
  documents: DocumentItem[];
}

interface UseListFoldersQueryProps {
  organizationId: string;
  parentFolderId?: string;
  enabled?: boolean;
}

export const buildListFoldersQueryKey = (
  organizationId: string,
  parentFolderId?: string
) => {
  return [
    "organizations",
    organizationId,
    "folders",
    "list",
    parentFolderId || "root",
  ];
};

export const useListFoldersQuery = ({
  organizationId,
  parentFolderId,
  enabled = true,
}: UseListFoldersQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildListFoldersQueryKey(organizationId, parentFolderId),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (parentFolderId) {
        params.append("parentFolderId", parentFolderId);
      }

      const response = await axios.get<ListFoldersResponse>(
        `/organizations/${organizationId}/folders${params.toString() ? `?${params.toString()}` : ""}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};

export type { Folder, DocumentItem, ListFoldersResponse };
