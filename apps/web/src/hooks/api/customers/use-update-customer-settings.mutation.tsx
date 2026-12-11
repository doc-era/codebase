import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import {
  buildCustomerSettingsQueryKey,
  CustomerSettings,
  invalidateCustomerFolderQueries,
} from "./use-customer-settings.query";

export type UpdateCustomerSettingsData = {
  clientFoldersEnabled: boolean;
  clientFoldersParentFolderId?: string | null;
  portalEnabled?: boolean;
  clientFolderTemplate?: string[];
};

export const useUpdateCustomerSettingsMutation = (organizationId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerSettings, Error, UpdateCustomerSettingsData>({
    mutationFn: async (data) => {
      const response = await axios.put<CustomerSettings>(
        `/organizations/${organizationId}/customer-settings`,
        data
      );
      return response.data;
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(buildCustomerSettingsQueryKey(organizationId), settings);
      invalidateCustomerFolderQueries(queryClient, organizationId);
      toast.success(t("customers.settings.toast.saved"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || t("customers.settings.toast.saveError"));
    },
  });
};
