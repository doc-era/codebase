import { createApiClient } from "@/lib/api-client";

// Calls that don't need a session (login, sign-up, external signing links...).
// Credentials are still sent so login can set the session cookie.
const publicApiClient = createApiClient();

export const usePublicAxios = () => publicApiClient;
