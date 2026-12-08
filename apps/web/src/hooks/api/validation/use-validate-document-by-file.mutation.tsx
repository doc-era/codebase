import { useMutation } from "@tanstack/react-query";
import type { SignedDocumentValidation } from "@/types/validation";
import { usePublicAxios } from "../usePublicAxios";

export function useValidateDocumentByFile() {
  const axios = usePublicAxios();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await axios.post<SignedDocumentValidation>(
        "/public/validate-document/file",
        formData,
        {
          // Uploads can take longer than the default timeout
          timeout: 0,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return data;
    },
  });
}



