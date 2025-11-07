"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type UserOrganization = {
  id: string;
  name: string;
  legalName: string | null;
  document: string | null;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
};

export function useUserOrganizationsQuery() {
  const axios = useAxios();

  return useQuery({
    queryKey: ["user", "organizations"],
    queryFn: async () => {
      const { data } = await axios.get<UserOrganization[]>(
        "/users/me/organizations"
      );
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
