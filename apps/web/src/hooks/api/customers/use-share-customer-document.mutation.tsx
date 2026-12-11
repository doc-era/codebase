import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";

type ShareOptions = { documentId: string; notify?: boolean };

const invalidateDocuments = (
  queryClient: ReturnType<typeof useQueryClient>,
  organizationId: string,
  customerId: string
) =>
  queryClient.invalidateQueries({
    queryKey: ["customers", organizationId, customerId, "documents"],
  });

const errorMessage = (error: unknown, fallback: string) =>
  (error as AxiosError<{ message?: string }>).response?.data?.message || fallback;

export const useShareCustomerDocument = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, ShareOptions>({
    mutationFn: async ({ documentId, notify }) => {
      const response = await axios.put(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal`,
        { notify: notify ?? false }
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success(t("customers.documents.toast.shared"));
    },
    onError: (error) => toast.error(errorMessage(error, t("customers.documents.toast.shareError"))),
  });
};

export const useUnshareCustomerDocument = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, string>({
    mutationFn: async (documentId) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal`
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success(t("customers.documents.toast.unshared"));
    },
    onError: (error) => toast.error(errorMessage(error, t("customers.documents.toast.unshareError"))),
  });
};

export const useUpdateSharedDocumentVersion = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, string>({
    mutationFn: async (documentId) => {
      const response = await axios.post(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal/update-version`
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success(t("customers.documents.toast.versionUpdated"));
    },
    onError: (error) => toast.error(errorMessage(error, t("customers.documents.toast.versionUpdateError"))),
  });
};
