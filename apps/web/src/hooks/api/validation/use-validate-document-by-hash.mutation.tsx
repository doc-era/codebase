import { useMutation } from "@tanstack/react-query";
import type { SignedDocumentValidation } from "@/types/validation";
import { usePublicAxios } from "../usePublicAxios";

interface ValidateByHashParams {
  hash: string;
}

export function useValidateDocumentByHash() {
  const axios = usePublicAxios();
  return useMutation({
    mutationFn: async (params: ValidateByHashParams) => {
      const { data } = await axios.post<SignedDocumentValidation>(
        "/public/validate-document/hash",
        params
      );
      return data;
    },
  });
}



