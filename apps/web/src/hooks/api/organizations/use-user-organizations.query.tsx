"use client";

import { useQuery } from "@tanstack/react-query";
import type { Locale } from "@doc-era/i18n";
import { useAxios } from "../useAxios";
import { useCurrentUser } from "@/hooks/use-current-user";

export type UserOrganization = {
  id: string;
  name: string;
  slug?: string;
  legalName: string | null;
  document: string | null;
  defaultLanguage: Locale;
  timezone: string;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
};

export function useUserOrganizationsQuery() {
  const axios = useAxios();
  const userId = useCurrentUser()?.id;

  return useQuery({
    // Scoped by user so one account never sees another's cached orgs. The
    // ["user", "organizations"] prefix still matches for invalidation.
    queryKey: ["user", "organizations", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await axios.get<UserOrganization[]>(
        "/users/me/organizations"
      );
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
