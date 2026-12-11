import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";

type UpdateOrganizationSlugResponse = { slug: string };

export const useUpdateOrganizationSlug = (orgId: string) => {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateOrganizationSlugResponse, Error, string>({
    mutationFn: async (slug) => {
      const response = await axios.put<UpdateOrganizationSlugResponse>(
        `/organizations/${orgId}/slug`,
        { slug }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", "organizations"] });
      toast.success(t("org.general.slugUpdated"));
    },
    onError: (error: unknown) => {
      const message = (error as AxiosError<{ message?: string | string[] }>).response?.data?.message;
      toast.error((Array.isArray(message) ? message[0] : message) || t("org.general.slugError"));
    },
  });
};
