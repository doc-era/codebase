import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PortalMe = {
  customerName: string;
  organizationName: string;
  representativeName?: string | null;
  /** The customer's own language, or the organization's default. */
  language?: string;
  /** The organization's IANA time zone (the one "overdue" is computed in). */
  timezone?: string;
};

/** `GET /portal/context`: the public identity of the portal's organization. */
export type PortalContext = {
  organizationName: string;
  defaultLanguage?: string;
  timezone?: string;
};

export function usePortalMe() {
  return useQuery({
    queryKey: ["portal", "me"],
    queryFn: async () => (await api.get<PortalMe>("/auth/me")).data,
  });
}
