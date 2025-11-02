import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { UserCertificate } from "@/types/certificate";

interface UseCertificatesQueryProps {
  enabled?: boolean;
}

export const useCertificatesQuery = ({
  enabled = true,
}: UseCertificatesQueryProps = {}) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["certificates"],
    queryFn: async () => {
      const response = await axios.get<UserCertificate[]>(
        "/users/me/certificates"
      );
      return response.data;
    },
    enabled,
  });
};

