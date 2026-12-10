import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PortalDocument = {
  id: string;
  name: string;
  sharedAt: string;
  mimeType: string;
  size: number;
  /** The client signed it: the file served is the signed copy. */
  signed: boolean;
};

export type PortalFolder = { id: string; name: string; documentCount: number };
export type PortalBreadcrumbItem = { id: string; name: string };

export type PortalDocumentsPage = {
  items: PortalDocument[];
  total: number;
  folders: PortalFolder[];
  breadcrumb: PortalBreadcrumbItem[];
};

export type PortalDocumentDetail = PortalDocument & { breadcrumb: PortalBreadcrumbItem[] };

export function usePortalDocuments(params: { page: number; limit: number; search: string; folderId?: string }) {
  return useQuery({
    queryKey: ["portal", "documents", params],
    queryFn: async () =>
      (
        await api.get<PortalDocumentsPage>("/documents", {
          params: {
            page: params.page,
            limit: params.limit,
            search: params.search || undefined,
            folderId: params.search ? undefined : params.folderId,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
  });
}

export function usePortalDocument(id: string) {
  return useQuery({
    queryKey: ["portal", "document", id],
    queryFn: async () => (await api.get<PortalDocumentDetail>(`/documents/${id}`)).data,
  });
}

export type FileDisposition = "inline" | "attachment";

/** Presigned URL (short-lived), so always fetched fresh. */
export async function fetchDocumentFileUrl(id: string, disposition: FileDisposition): Promise<string> {
  const res = await api.get<{ url: string; expiresIn: number }>(`/documents/${id}/file`, {
    params: { disposition },
  });
  return res.data.url;
}
