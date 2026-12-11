import axios, { AxiosError } from "axios";
import { getDocumentLocale } from "@/i18n/locale-cookie";

export const CSRF_COOKIE = "de_portal_csrf";
export const CSRF_HEADER = "X-CSRF-Token";

const SAFE_METHODS = new Set(["get", "head", "options"]);
const PUBLIC_PATHS = ["/entrar", "/ativar", "/esqueci-senha", "/redefinir-senha", "/nao-encontrado"];

function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === CSRF_COOKIE) return decodeURIComponent(value.join("="));
  }
  return null;
}

/**
 * Client for the portal API through the same-origin proxy (/api/* ->
 * API /portal/*). The session is an httpOnly cookie; writes echo the CSRF
 * cookie in a header.
 */
export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  // The API translates its messages by this header: send the language the
  // page was rendered in.
  const locale = getDocumentLocale();
  if (locale) config.headers.set("Accept-Language", locale);

  if (!SAFE_METHODS.has((config.method ?? "get").toLowerCase())) {
    const csrf = getCsrfToken();
    if (csrf) config.headers.set(CSRF_HEADER, csrf);
  }
  return config;
});

api.interceptors.response.use(undefined, (error: AxiosError) => {
  if (error.response?.status === 401 && typeof window !== "undefined") {
    const { pathname } = window.location;
    // A 401 on a public screen is a wrong password, not an expired session
    if (!PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
      window.location.assign("/entrar");
    }
  }
  return Promise.reject(error);
});

// Default messages for errors that carry no API message, translated by
// <ErrorMessageDefaults/> (mounted in Providers) in the page's language.
// Until then (an error before the first effect) the pt-BR last resort applies.
const LAST_RESORT_MESSAGE = "Algo deu errado. Tente novamente.";
let errorDefaults: { generic: string; network: string } = { generic: "", network: "" };

export function setErrorDefaults(defaults: { generic: string; network: string }) {
  errorDefaults = defaults;
}

/**
 * The API's message (already in the page's language: axios sends
 * Accept-Language), or a translated generic/network fallback.
 */
export function getErrorMessage(error: unknown, fallback: string = errorDefaults.generic || LAST_RESORT_MESSAGE): string {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(message) && message.length) return message[0];
    if (typeof message === "string" && message) return message;
    if (!error.response) return errorDefaults.network || fallback;
  }
  return fallback;
}

export function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}
