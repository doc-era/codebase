import { createApiClient } from "@/lib/api-client";
import { logout } from "@/lib/session";

// Created once per module (not per render). A 401 ends the session and sends
// the user to login with ?redirect=<current path>.
const apiClient = createApiClient({
  onUnauthorized: () => logout({ returnHere: true }),
});

export const useAxios = () => apiClient;
