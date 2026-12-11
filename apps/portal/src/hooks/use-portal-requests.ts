import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PortalRequestStatus = "pending" | "submitted" | "accepted";

export type PortalRequest = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: PortalRequestStatus;
  rejectionReason: string | null;
  createdAt: string;
  submittedAt: string | null;
  files: { documentId: string; name: string }[];
};

const REQUESTS_KEY = ["portal", "requests"] as const;

export function usePortalRequests() {
  return useQuery({
    queryKey: REQUESTS_KEY,
    queryFn: async () => (await api.get<{ items: PortalRequest[] }>("/requests")).data.items,
  });
}

/** Pending count for the nav badge; shares the requests query. */
export function usePendingRequestCount() {
  return useQuery({
    queryKey: REQUESTS_KEY,
    queryFn: async () => (await api.get<{ items: PortalRequest[] }>("/requests")).data.items,
    select: (items) => items.filter((r) => r.status === "pending").length,
  });
}

/** Why a direct-to-storage upload failed; the UI maps it to a translated message. */
export type StorageUploadFailure = "expired" | "failed" | "network";

export class StorageUploadError extends Error {
  constructor(readonly reason: StorageUploadFailure) {
    super(reason);
    this.name = "StorageUploadError";
  }
}

type UploadUrl = { key: string; url: string; headers: Record<string, string>; expiresIn: number };

export async function createUploadUrl(
  requestId: string,
  file: { filename: string; mimeType: string; size: number },
  signal?: AbortSignal,
): Promise<UploadUrl> {
  return (await api.post<UploadUrl>(`/requests/${requestId}/upload-url`, file, { signal })).data;
}

/**
 * PUTs the raw file straight to storage. Deliberately not the portal `api`
 * instance: no cookies, no CSRF header, only the headers the URL was signed with.
 */
export function putToStorage(
  target: Pick<UploadUrl, "url" | "headers">,
  file: File,
  onProgress: (percent: number) => void,
): { promise: Promise<void>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<void>((resolve, reject) => {
    xhr.open("PUT", target.url);
    xhr.withCredentials = false;
    for (const [name, value] of Object.entries(target.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new StorageUploadError(xhr.status === 403 ? "expired" : "failed"));
    xhr.onerror = () => reject(new StorageUploadError("network"));
    xhr.onabort = () => reject(new Error("aborted"));
    xhr.send(file);
  });
  return { promise, abort: () => xhr.abort() };
}

export function useInvalidateRequests() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });
}

export function useSubmitRequest(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (files: { key: string; filename: string }[]) =>
      (await api.post<{ status: "submitted" }>(`/requests/${requestId}/submit`, { files })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REQUESTS_KEY }),
  });
}
