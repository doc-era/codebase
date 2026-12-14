import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";

type UpdateOrganizationData = {
  name: string;
  legalName?: string;
  document?: string;
  defaultLanguage?: Locale;
  timezone?: string;
};

type UpdateOrganizationResponse = {
  id: string;
  name: string;
  legalName?: string | null;
  document?: string | null;
};

export const useUpdateOrganizationMutation = (orgId: string) => {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateOrganizationResponse, Error, UpdateOrganizationData>(
    {
      mutationFn: async (data: UpdateOrganizationData) => {
        const response = await axios.patch(`/organizations/${orgId}`, data);
        return response.data;
      },
      onSuccess: () => {
        // Invalidate the organizations query to refetch fresh data
        queryClient.invalidateQueries({ queryKey: ["user", "organizations"] });
        toast.success(t("org.general.updated"));
      },
      onError: (error: unknown) => {
        toast.error(
          (error as AxiosError<{ message: string }>)?.response?.data?.message ||
            t("org.general.updateError")
        );
      },
    }
  );
};
