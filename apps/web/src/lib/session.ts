import axios from "axios";
import { getApiUrl, getCsrfToken, CSRF_HEADER } from "./api-client";
import { getQueryClient } from "./query-client";

/**
 * localStorage keys holding non-sensitive session data. The access tokens are
 * httpOnly cookies set by the API and are never readable here.
 */
export const SESSION_KEYS = {
  user: "user",
  currentOrgId: "currentOrgId",
  admin: "admin",
} as const;

/** Keys where tokens were stored before the move to httpOnly cookies. */
const LEGACY_TOKEN_KEYS = ["accessToken", "adminAccessToken"];

export const LOGIN_PATH = "/auth/login";
export const ADMIN_LOGIN_PATH = "/admin/auth/login";

/** Fired (on window) whenever the stored user changes in this tab. */
export const USER_CHANGED_EVENT = "docera:user-changed";

/** Fired (on window) whenever the stored admin changes in this tab. */
export const ADMIN_CHANGED_EVENT = "docera:admin-changed";

export type StoredUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  [key: string]: unknown;
};

function safeGet(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (private mode, quota): keep going without it.
  }
}

function safeRemove(keys: string[]) {
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage unavailable (private mode, blocked): nothing to clear.
    }
  }
}

/**
 * One-time cleanup: drops tokens left in localStorage by older versions of
 * the app. Safe to call on every load.
 */
export function clearLegacyTokens() {
  if (typeof window === "undefined") return;
  safeRemove(LEGACY_TOKEN_KEYS);
}

/**
 * True when a user is signed in on this browser, as far as the client knows
 * (the session cookie itself is httpOnly; an expired one surfaces as a 401).
 */
export function hasUserSession(): boolean {
  return !!getStoredUser();
}

export function getStoredUserRaw(): string | null {
  return safeGet(SESSION_KEYS.user);
}

/** Parses a stored user, returning null for missing or malformed data. */
export function parseStoredUser(raw: string | null): StoredUser | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value && typeof value === "object" && typeof value.id === "string") {
      return value as StoredUser;
    }
  } catch {
    // Corrupted entry: treat as logged out.
  }
  return null;
}

export function getStoredUser(): StoredUser | null {
  return parseStoredUser(getStoredUserRaw());
}

export function setStoredUser(user: StoredUser) {
  try {
    localStorage.setItem(SESSION_KEYS.user, JSON.stringify(user));
  } catch {
    // Ignore quota/availability errors; the profile query is the fallback.
  }
  window.dispatchEvent(new Event(USER_CHANGED_EVENT));
}

/** The organization last opened by the user (restored on next visit). */
export function getCurrentOrgId(): string | null {
  return safeGet(SESSION_KEYS.currentOrgId);
}

export function setCurrentOrgId(orgId: string | null) {
  if (orgId) safeSet(SESSION_KEYS.currentOrgId, orgId);
  else safeRemove([SESSION_KEYS.currentOrgId]);
}

/* ---------- Admin (back-office) session ---------- */

export type StoredAdmin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive?: boolean;
  [key: string]: unknown;
};

export function getStoredAdminRaw(): string | null {
  return safeGet(SESSION_KEYS.admin);
}

/** Parses a stored admin, returning null for missing or malformed data. */
export function parseStoredAdmin(raw: string | null): StoredAdmin | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value && typeof value === "object" && typeof value.id === "string") {
      return value as StoredAdmin;
    }
  } catch {
    // Corrupted entry: treat as logged out.
  }
  return null;
}

export function getStoredAdmin(): StoredAdmin | null {
  return parseStoredAdmin(getStoredAdminRaw());
}

/** True when an admin is signed in on this browser, as far as the client knows. */
export function hasAdminSession(): boolean {
  return !!getStoredAdmin();
}

export function setStoredAdmin(admin: StoredAdmin) {
  safeSet(SESSION_KEYS.admin, JSON.stringify(admin));
  window.dispatchEvent(new Event(ADMIN_CHANGED_EVENT));
}

/**
 * Saves a fresh admin login (the API already set the session cookie) and
 * drops any cached data from a previous session.
 */
export function startAdminSession(admin: StoredAdmin) {
  getQueryClient().clear();
  clearLegacyTokens();
  setStoredAdmin(admin);
}

/**
 * Saves a fresh login (the API already set the session cookie) and drops any
 * cached data from a previous session.
 */
export function startSession(user: StoredUser) {
  getQueryClient().clear();
  clearLegacyTokens();
  setStoredUser(user);
}

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function withRedirect(loginPath: string): string {
  const path = currentPath();
  // Never bounce back to an auth page (avoids redirect loops).
  if (window.location.pathname.startsWith(loginPath) || path === "/") {
    return loginPath;
  }
  return `${loginPath}?redirect=${encodeURIComponent(path)}`;
}

type LogoutOptions = {
  /** Append ?redirect=<current path> so login returns the user here. */
  returnHere?: boolean;
};

let loggingOut = false;

const LOGOUT_TIMEOUT_MS = 5_000;

/**
 * Asks the API to clear the httpOnly session cookie. Best effort: the local
 * state is cleared even when the call fails (the cookie then just expires).
 */
async function clearServerSession(path: string) {
  try {
    const csrf = getCsrfToken();
    await axios.post(path, undefined, {
      baseURL: getApiUrl(),
      withCredentials: true,
      timeout: LOGOUT_TIMEOUT_MS,
      headers: csrf ? { [CSRF_HEADER]: csrf } : undefined,
    });
  } catch {
    // Offline or API down: carry on with the local cleanup.
  }
}

/**
 * Ends the user session: clears the session cookie (via the API), stored
 * user data and every cached query, then does a full navigation to login so
 * no in-memory state survives.
 */
export function logout({ returnHere = false }: LogoutOptions = {}) {
  if (typeof window === "undefined" || loggingOut) return;
  loggingOut = true;
  const target = returnHere ? withRedirect(LOGIN_PATH) : LOGIN_PATH;
  void clearServerSession("/auth/logout").finally(() => {
    safeRemove([
      ...LEGACY_TOKEN_KEYS,
      SESSION_KEYS.user,
      SESSION_KEYS.currentOrgId,
    ]);
    getQueryClient().clear();
    window.location.assign(target);
  });
}

/** Same as logout() for the back-office (admin) session. */
export function adminLogout() {
  if (typeof window === "undefined" || loggingOut) return;
  loggingOut = true;
  void clearServerSession("/admin/auth/logout").finally(() => {
    safeRemove([...LEGACY_TOKEN_KEYS, SESSION_KEYS.admin]);
    getQueryClient().clear();
    window.location.assign(ADMIN_LOGIN_PATH);
  });
}
