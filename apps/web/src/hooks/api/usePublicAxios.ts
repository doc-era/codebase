import { createApiClient } from "@/lib/api-client";

// Unauthenticated calls (login, sign-up, external signing links...).
const publicApiClient = createApiClient();

export const usePublicAxios = () => publicApiClient;
