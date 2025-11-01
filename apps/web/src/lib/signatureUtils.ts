import {
  SignatureRequestStatus,
  SignatureFlowType,
  SignerStatus,
  SignatureRequest,
  SignatureRequestListItem,
  SignatureRequestSigner,
} from "@/types/signature";

export function getSignatureStatusLabel(
  status: SignatureRequestStatus
): string {
  const labels: Record<SignatureRequestStatus, string> = {
    [SignatureRequestStatus.PENDING]: "Pendente",
    [SignatureRequestStatus.IN_PROGRESS]: "Em Andamento",
    [SignatureRequestStatus.COMPLETED]: "Concluída",
    [SignatureRequestStatus.CANCELLED]: "Cancelada",
    [SignatureRequestStatus.EXPIRED]: "Expirada",
  };
  return labels[status] || status;
}

export function getSignerStatusLabel(status: SignerStatus): string {
  const labels: Record<SignerStatus, string> = {
    [SignerStatus.PENDING]: "Aguardando",
    [SignerStatus.SIGNED]: "Assinado",
    [SignerStatus.DECLINED]: "Recusado",
  };
  return labels[status] || status;
}

export function getFlowTypeLabel(flowType: SignatureFlowType): string {
  const labels: Record<SignatureFlowType, string> = {
    [SignatureFlowType.SEQUENTIAL]: "Sequencial",
    [SignatureFlowType.PARALLEL]: "Paralelo",
  };
  return labels[flowType] || flowType;
}

export function getSignatureProgress(
  signers: SignatureRequestSigner[]
): string {
  const signedCount = signers.filter(
    (s) => s.status === SignerStatus.SIGNED
  ).length;
  const totalCount = signers.length;
  return `${signedCount} de ${totalCount}`;
}

export function isSignatureRequestActive(
  request: SignatureRequest | SignatureRequestListItem
): boolean {
  return (
    request.status === SignatureRequestStatus.PENDING ||
    request.status === SignatureRequestStatus.IN_PROGRESS
  );
}

export function canCancelRequest(
  request: SignatureRequest | SignatureRequestListItem,
  userId: string
): boolean {
  if (!isSignatureRequestActive(request)) {
    return false;
  }
  return request.requestedBy.id === userId;
}

export function canSignRequest(
  request: SignatureRequest | SignatureRequestListItem,
  userId: string
): { canSign: boolean; signerId?: string } {
  if (!isSignatureRequestActive(request)) {
    return { canSign: false };
  }

  const currentUserSigner = request.signers.find((s) => s.userId === userId);
  if (!currentUserSigner) {
    return { canSign: false };
  }

  if (currentUserSigner.status !== SignerStatus.PENDING) {
    return { canSign: false };
  }

  // For sequential flow, check if it's the user's turn
  if (request.flowType === SignatureFlowType.SEQUENTIAL) {
    // Find the first pending signer by order
    const nextPendingSigner = request.signers
      .filter((s) => s.status === SignerStatus.PENDING)
      .sort((a, b) => a.order - b.order)[0];

    if (nextPendingSigner?.id !== currentUserSigner.id) {
      return { canSign: false };
    }
  }

  return { canSign: true, signerId: currentUserSigner.id };
}

export function formatSignatureHash(hash: string): string {
  if (!hash) return "";
  // Format hash as: XXXX...XXXX (first 4 and last 4 characters)
  if (hash.length <= 8) return hash;
  return `${hash.substring(0, 4)}...${hash.substring(hash.length - 4)}`;
}

export function getSignatureStatusColor(
  status: SignatureRequestStatus
): "default" | "secondary" | "destructive" | "outline" {
  const colors: Record<
    SignatureRequestStatus,
    "default" | "secondary" | "destructive" | "outline"
  > = {
    [SignatureRequestStatus.PENDING]: "secondary",
    [SignatureRequestStatus.IN_PROGRESS]: "default",
    [SignatureRequestStatus.COMPLETED]: "outline",
    [SignatureRequestStatus.CANCELLED]: "secondary",
    [SignatureRequestStatus.EXPIRED]: "destructive",
  };
  return colors[status] || "default";
}

export function getSignerStatusColor(
  status: SignerStatus
): "default" | "secondary" | "destructive" | "outline" {
  const colors: Record<
    SignerStatus,
    "default" | "secondary" | "destructive" | "outline"
  > = {
    [SignerStatus.PENDING]: "secondary",
    [SignerStatus.SIGNED]: "outline",
    [SignerStatus.DECLINED]: "destructive",
  };
  return colors[status] || "default";
}
