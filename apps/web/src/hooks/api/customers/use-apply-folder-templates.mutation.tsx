import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { invalidateCustomerFolderQueries } from "./use-customer-settings.query";

export const useApplyFolderTemplatesMutation = (organizationId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await axios.post(`/organizations/${organizationId}/customer-settings/apply-folder-templates`);
    },
    onSuccess: () => {
      // Runs in the background; this picks up what is already done
      invalidateCustomerFolderQueries(queryClient, organizationId);
      toast.success(t("customers.settings.toast.applyTemplates"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || t("customers.settings.toast.applyTemplatesError"));
    },
  });
};
