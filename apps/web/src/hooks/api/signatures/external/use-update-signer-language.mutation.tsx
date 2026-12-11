import { useMutation } from "@tanstack/react-query";
import type { Locale } from "@doc-era/i18n";
import { usePublicAxios } from "../../usePublicAxios";

/** Saves the language the signer picked on the signing page (used for later emails). */
export const useUpdateSignerLanguageMutation = ({
  token,
  onError,
}: {
  token: string;
  onError?: () => void;
}) => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({ language }: { language: Locale }) => {
      await axios.patch(`/public/sign/${token}/language`, { language });
    },
    onError,
  });
};
