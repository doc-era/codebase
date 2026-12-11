"use client";

import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateExternalSignatureImageParams = {
  token: string;
  sessionToken: string;
  type: "text" | "upload" | "draw";
  textData?: { name: string; font: string };
  imageFile?: File;
  drawData?: string;
};

type CreateExternalSignatureImageResponse = {
  id: string;
  storageFileId: string;
  type: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export function useCreateExternalSignatureImageMutation() {
  const axios = usePublicAxios();
  const t = useTranslations();

  return useMutation<
    CreateExternalSignatureImageResponse,
    AxiosError<{ message?: string }>,
    CreateExternalSignatureImageParams
  >({
    mutationFn: async (params) => {
      const { token, sessionToken, type, textData, imageFile, drawData } =
        params;

      const formData = new FormData();
      formData.append("type", type);
      formData.append("sessionToken", sessionToken);
      if (textData) {
        formData.append("textData", JSON.stringify(textData));
      }
      if (drawData) {
        formData.append("drawData", drawData);
      }
      if (imageFile) {
        formData.append("imageFile", imageFile);
      }

      const response = await axios.post<CreateExternalSignatureImageResponse>(
        `/public/sign/${token}/create-signature`,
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
    onSuccess: () => {
      toast.success(t("signing.toast.signatureCreated"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("signing.errors.createSignature")
      );
    },
  });
}
