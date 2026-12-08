import { createApiClient } from "@/lib/api-client";
import { adminLogout } from "@/lib/session";

// Created once per module (not per render). The session is the httpOnly
// de_admin_at cookie set by the API.
const adminApiClient = createApiClient({
  onUnauthorized: adminLogout,
});

export const useAdminAxios = () => adminApiClient;
