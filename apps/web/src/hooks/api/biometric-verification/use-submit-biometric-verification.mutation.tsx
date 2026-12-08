import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";

type SubmitBiometricVerificationData = {
  token: string;
  documentPhoto: File;
  selfie: File;
};

type SubmitBiometricVerificationResponse = {
  success: boolean;
  isMatch: boolean | null;
  similarityScore: number | null;
  verificationId: string;
};

export const useSubmitBiometricVerificationMutation = () => {
  const axios = usePublicAxios();

  return useMutation<
    SubmitBiometricVerificationResponse,
    Error,
    SubmitBiometricVerificationData
  >({
    mutationFn: async (data: SubmitBiometricVerificationData) => {
      const formData = new FormData();
      formData.append("token", data.token);
      formData.append("documentPhoto", data.documentPhoto);
      formData.append("selfiePhoto", data.selfie);

      const response = await axios.post(
        "/biometric-verification/submit",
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
  });
};

