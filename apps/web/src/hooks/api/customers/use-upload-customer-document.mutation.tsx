import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

export type UploadCustomerDocumentData = {
  name: string;
  description?: string;
  storageFileId: string;
  customerServiceFlowId?: string;
  folderId?: string;
};

export type UploadCustomerDocumentResult = {
  id: string;
  versionId: string;
  folderId: string;
};

interface UseUploadCustomerDocumentMutationProps {
  organizationId: string;
  customerId: string;
  /** Skip the success toast when the caller follows up with another action. */
  silent?: boolean;
}

/** `code` of the 400 the API answers when the customer folder is gone and a folder must be picked. */
export const NEEDS_FOLDER_CODE = "errors.customers.selectFolder";

export const useUploadCustomerDocumentMutation = ({
  organizationId,
  customerId,
  silent = false,
}: UseUploadCustomerDocumentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<UploadCustomerDocumentResult, AxiosError<{ message?: string }>, UploadCustomerDocumentData>({
    mutationFn: async (data) => {
      const response = await axios.post<UploadCustomerDocumentResult>(
        `/organizations/${organizationId}/customers/${customerId}/documents/upload`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders"],
      });
      if (!silent) toast.success(t("customers.documents.toast.uploaded"));
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || t("customers.documents.toast.uploadError"));
    },
  });
};

export const isNeedsFolderError = (error: unknown) => {
  const e = error as AxiosError<{ code?: string }>;
  return e?.response?.status === 400 && e.response.data?.code === NEEDS_FOLDER_CODE;
};
