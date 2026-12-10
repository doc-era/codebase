import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PortalMe = {
  customerName: string;
  organizationName: string;
  representativeName?: string | null;
  /** The customer's own language, or the organization's default. */
  language?: string;
};

export function usePortalMe() {
  return useQuery({
    queryKey: ["portal", "me"],
    queryFn: async () => (await api.get<PortalMe>("/auth/me")).data,
  });
}
