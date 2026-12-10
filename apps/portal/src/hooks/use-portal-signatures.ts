import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PortalSignatureStatus = "pending" | "signed";

export type PortalSignature = {
  signerId: string;
  requestId: string;
  documentName: string;
  requestedBy: string | null;
  message: string | null;
  status: PortalSignatureStatus;
  createdAt: string;
  expiresAt: string | null;
  signedAt: string | null;
  canSignNow: boolean;
};

export type PortalSignatureDetail = PortalSignature & {
  flowType: string;
  biometricVerified: boolean;
};

export type BiometricStatus = "none" | "pending" | "completed" | "failed" | "expired";

const SIGNATURES_KEY = ["portal", "signatures"] as const;

export function usePortalSignatures() {
  return useQuery({
    queryKey: SIGNATURES_KEY,
    queryFn: async () => (await api.get<{ items: PortalSignature[] }>("/signatures")).data.items,
  });
}

/** Count of signatures the client can sign right now, for the nav badge. */
export function usePendingSignatureCount() {
  return useQuery({
    queryKey: SIGNATURES_KEY,
    queryFn: async () => (await api.get<{ items: PortalSignature[] }>("/signatures")).data.items,
    select: (items) => items.filter((s) => s.status === "pending" && s.canSignNow).length,
  });
}

export function usePortalSignature(signerId: string) {
  return useQuery({
    queryKey: ["portal", "signature", signerId],
    queryFn: async () => (await api.get<PortalSignatureDetail>(`/signatures/${signerId}`)).data,
    retry: false,
  });
}

export function useInvalidateSignatures() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: SIGNATURES_KEY }),
      qc.invalidateQueries({ queryKey: ["portal", "signature"] }),
      qc.invalidateQueries({ queryKey: ["portal", "documents"] }),
      qc.invalidateQueries({ queryKey: ["portal", "document"] }),
    ]);
}

/** Presigned URL (short-lived): the original while pending, the signed copy once complete. */
export async function fetchSignatureFileUrl(signerId: string): Promise<string> {
  return (await api.get<{ url: string; expiresIn: number }>(`/signatures/${signerId}/file`)).data.url;
}

export async function startBiometric(signerId: string): Promise<{ token: string; url: string }> {
  return (await api.post<{ token: string; url: string }>(`/signatures/${signerId}/biometric`)).data;
}

export async function fetchBiometricStatus(signerId: string) {
  return (await api.get<{ status: BiometricStatus; attached: boolean }>(`/signatures/${signerId}/biometric`)).data;
}

export async function uploadSignatureImage(signerId: string, png: Blob): Promise<string> {
  const form = new FormData();
  form.append("type", "upload");
  form.append("imageFile", png, "assinatura.png");
  const res = await api.post<{ id: string }>(`/signatures/${signerId}/signature-image`, form, {
    // Let the browser set the multipart boundary
    headers: { "Content-Type": undefined },
  });
  return res.data.id;
}

export function useSignDocument(signerId: string) {
  const invalidate = useInvalidateSignatures();
  return useMutation({
    mutationFn: async (input: { cpf: string; signatureImageId?: string }) =>
      (await api.post<{ status: "signed"; requestCompleted: boolean }>(`/signatures/${signerId}/sign`, input)).data,
    onSuccess: () => invalidate(),
  });
}

export function useDeclineSignature(signerId: string) {
  const invalidate = useInvalidateSignatures();
  return useMutation({
    mutationFn: async (reason: string) => (await api.post(`/signatures/${signerId}/decline`, { reason })).data,
    onSuccess: () => invalidate(),
  });
}
