import axios, { AxiosError, type AxiosInstance } from "axios";
import { env } from "next-runtime-env";

/** Default request timeout. Uploads override it with `timeout: 0`. */
export const DEFAULT_TIMEOUT_MS = 30_000;

const DEV_FALLBACK_API_URL = "http://localhost:3001";

/**
 * NEXT_PUBLIC_API_URL is injected at runtime (next-runtime-env), so it is read
 * per request rather than when this module loads. A missing value is a
 * deployment error: in production fail loudly instead of silently calling
 * localhost.
 */
export function getApiUrl(): string {
  const apiUrl = env("NEXT_PUBLIC_API_URL");
  if (apiUrl) return apiUrl;

  if (process.env.NODE_ENV === "production") {
    const message =
      "NEXT_PUBLIC_API_URL is not set: the web app cannot reach the API.";
    console.error(message);
    throw new Error(message);
  }
  return DEV_FALLBACK_API_URL;
}

type ApiClientOptions = {
  /** localStorage key of the bearer token to send; omit for public calls. */
  tokenKey?: string;
  /** Called on a 401 response from an authenticated client. */
  onUnauthorized?: () => void;
};

export function createApiClient({
  tokenKey,
  onUnauthorized,
}: ApiClientOptions = {}): AxiosInstance {
  const instance = axios.create({
    timeout: DEFAULT_TIMEOUT_MS,
    headers: { "Content-Type": "application/json" },
  });

  instance.interceptors.request.use((config) => {
    config.baseURL ??= getApiUrl();

    if (tokenKey && typeof window !== "undefined") {
      let token: string | null = null;
      try {
        token = localStorage.getItem(tokenKey);
      } catch {
        // Storage unavailable: send the request unauthenticated.
      }
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  });

  if (onUnauthorized) {
    instance.interceptors.response.use(undefined, (error: AxiosError) => {
      if (error.response?.status === 401 && typeof window !== "undefined") {
        onUnauthorized();
      }
      return Promise.reject(error);
    });
  }

  return instance;
}
