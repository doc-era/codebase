import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Locale } from "@doc-era/i18n";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { getStoredUser, setStoredUser } from "@/lib/session";

type UpdateProfileData = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  cpf?: string;
  language?: Locale;
};

type UpdateProfileResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  cpf: string | null;
  language: Locale;
  isActive: boolean;
  updatedAt: string;
};

export const useUpdateProfileMutation = () => {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<UpdateProfileResponse, Error, UpdateProfileData>({
    mutationFn: async (data: UpdateProfileData) => {
      const response = await axios.patch("/auth/profile", data);
      return response.data;
    },
    onSuccess: (data) => {
      // Update the profile query cache
      queryClient.invalidateQueries({ queryKey: ["profile"] });

      // Update localStorage with new user data
      const currentUser = getStoredUser();
      if (currentUser) {
        setStoredUser({
          ...currentUser,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          cpf: data.cpf,
        });
      }

      toast.success(t("org.profile.updated"));
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || t("org.profile.updateError");
      toast.error(message);
    },
  });
};
