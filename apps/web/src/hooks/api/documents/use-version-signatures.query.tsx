import { useQuery } from "@tanstack/react-query";
import { ExistingSignature } from "@/types/document";
import { useAxios } from "../useAxios";

interface UseVersionSignaturesQueryProps {
  organizationId: string;
  documentId: string;
  versionId: string;
  enabled?: boolean;
}

interface VersionSignaturesResponse {
  signatures: ExistingSignature[];
}

export const useVersionSignaturesQuery = ({
  organizationId,
  documentId,
  versionId,
  enabled = true,
}: UseVersionSignaturesQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: [
      "organizations",
      organizationId,
      "documents",
      documentId,
      "versions",
      versionId,
      "signatures",
    ],
    queryFn: async () => {
      const response = await axios.get<VersionSignaturesResponse>(
        `/organizations/${organizationId}/documents/${documentId}/versions/${versionId}/signatures`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId && !!versionId,
  });
};
