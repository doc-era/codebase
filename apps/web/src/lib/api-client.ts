import axios, { AxiosError, type AxiosInstance } from "axios";
import { env } from "next-runtime-env";
import { getDocumentLocale } from "@/i18n/locale-cookie";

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

/** Non-httpOnly cookie set by the API next to the session cookie. */
export const CSRF_COOKIE = "de_csrf";
export const CSRF_HEADER = "X-CSRF-Token";

const SAFE_METHODS = new Set(["get", "head", "options"]);

/** Reads the double-submit CSRF token the API set at login (if any). */
export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === CSRF_COOKIE) return decodeURIComponent(value.join("="));
  }
  return null;
}

type ApiClientOptions = {
  /** Called on a 401 response from an authenticated client. */
  onUnauthorized?: () => void;
};

/**
 * The session lives in httpOnly cookies set by the API (de_at for users,
 * de_admin_at for the back office), so every client sends credentials and
 * echoes the CSRF cookie on writes. No token is stored or read in JS.
 */
export function createApiClient({
  onUnauthorized,
}: ApiClientOptions = {}): AxiosInstance {
  const instance = axios.create({
    timeout: DEFAULT_TIMEOUT_MS,
    headers: { "Content-Type": "application/json" },
    withCredentials: true,
  });

  instance.interceptors.request.use((config) => {
    config.baseURL ??= getApiUrl();

    // The API translates errors and stores a new account's language from
    // this header: send the language the page was rendered in.
    const locale = getDocumentLocale();
    if (locale) config.headers.set("Accept-Language", locale);

    if (!SAFE_METHODS.has((config.method ?? "get").toLowerCase())) {
      const csrf = getCsrfToken();
      if (csrf) config.headers.set(CSRF_HEADER, csrf);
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
