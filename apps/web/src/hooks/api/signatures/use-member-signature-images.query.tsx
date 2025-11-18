import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type SignatureImage = {
  id: string;
  storageFileId: string;
  type: "text" | "upload" | "draw";
  metadata: Record<string, unknown>;
  isActive: boolean;
  storageFile: {
    id: string;
    key: string;
  };
  createdAt: string;
};

interface UseMemberSignatureImagesQueryProps {
  orgId: string;
  memberId: string;
  enabled?: boolean;
}

export const useMemberSignatureImagesQuery = ({
  orgId,
  memberId,
  enabled = true,
}: UseMemberSignatureImagesQueryProps) => {
  const axios = useAxios();

  return useQuery<SignatureImage[]>({
    queryKey: ["member-signature-images", orgId, memberId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/members/${memberId}/signature-images`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!memberId,
  });
};
