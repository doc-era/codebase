import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type CreateSignatureImageParams = {
  orgId: string;
  memberId: string;
  type: "text" | "upload" | "draw";
  textData?: { name: string; font: string };
  imageFile?: File;
  drawData?: string; // base64 PNG string
};

export const useCreateSignatureImageMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateSignatureImageParams) => {
      const formData = new FormData();
      formData.append("type", params.type);

      if (params.type === "text" && params.textData) {
        formData.append("textData", JSON.stringify(params.textData));
      } else if (params.type === "upload" && params.imageFile) {
        formData.append("imageFile", params.imageFile);
      } else if (params.type === "draw" && params.drawData) {
        formData.append("drawData", params.drawData);
      }

      const response = await axios.post(
        `/organizations/${params.orgId}/members/${params.memberId}/signature-images`,
        formData,
        {
          // Uploads can take longer than the default timeout
          timeout: 0,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "member-signature-images",
          variables.orgId,
          variables.memberId,
        ],
      });
      toast.success(t("signing.sender.dialogs.toasts.imageCreated"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("signing.sender.dialogs.toasts.imageCreateError"));
    },
  });
};
