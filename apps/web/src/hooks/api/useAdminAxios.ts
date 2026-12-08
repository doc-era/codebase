import { createApiClient } from "@/lib/api-client";
import { adminLogout, SESSION_KEYS } from "@/lib/session";

// Created once per module (not per render).
const adminApiClient = createApiClient({
  tokenKey: SESSION_KEYS.adminAccessToken,
  onUnauthorized: adminLogout,
});

export const useAdminAxios = () => adminApiClient;
