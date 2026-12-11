import { useQuery } from "@tanstack/react-query";
import type { Locale } from "@doc-era/i18n";
import { useAxios } from "../useAxios";

export type UserProfile = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  cpf: string | null;
  /** UI and email language. */
  language: Locale;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const useProfileQuery = (enabled: boolean = true) => {
  const axios = useAxios();

  return useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: async () => {
      const response = await axios.get("/auth/profile");
      return response.data;
    },
    enabled,
  });
};
