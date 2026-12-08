import { getQueryClient } from "./query-client";

/** localStorage keys holding session data (tokens stay in localStorage for now). */
export const SESSION_KEYS = {
  accessToken: "accessToken",
  user: "user",
  currentOrgId: "currentOrgId",
  adminAccessToken: "adminAccessToken",
  admin: "admin",
} as const;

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

export function getAccessToken(): string | null {
  return safeGet(SESSION_KEYS.accessToken);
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

export function getAdminAccessToken(): string | null {
  return safeGet(SESSION_KEYS.adminAccessToken);
}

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

/** True when both the admin token and a valid stored admin are present. */
export function hasAdminSession(): boolean {
  return !!getAdminAccessToken() && !!getStoredAdmin();
}

export function setStoredAdmin(admin: StoredAdmin) {
  safeSet(SESSION_KEYS.admin, JSON.stringify(admin));
  window.dispatchEvent(new Event(ADMIN_CHANGED_EVENT));
}

/** Saves a fresh admin login and drops any cached data from a previous session. */
export function startAdminSession(accessToken: string, admin: StoredAdmin) {
  getQueryClient().clear();
  safeSet(SESSION_KEYS.adminAccessToken, accessToken);
  setStoredAdmin(admin);
}

/** Saves a fresh login and drops any cached data from a previous session. */
export function startSession(accessToken: string, user: StoredUser) {
  getQueryClient().clear();
  try {
    localStorage.setItem(SESSION_KEYS.accessToken, accessToken);
  } catch {
    // Without storage the next request gets a 401 and returns to login.
  }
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

/**
 * Ends the user session: clears stored credentials and every cached query,
 * then does a full navigation to login so no in-memory state survives.
 */
export function logout({ returnHere = false }: LogoutOptions = {}) {
  if (typeof window === "undefined" || loggingOut) return;
  loggingOut = true;
  safeRemove([
    SESSION_KEYS.accessToken,
    SESSION_KEYS.user,
    SESSION_KEYS.currentOrgId,
  ]);
  getQueryClient().clear();
  window.location.assign(returnHere ? withRedirect(LOGIN_PATH) : LOGIN_PATH);
}

/** Same as logout() for the back-office (admin) session. */
export function adminLogout() {
  if (typeof window === "undefined" || loggingOut) return;
  loggingOut = true;
  safeRemove([SESSION_KEYS.adminAccessToken, SESSION_KEYS.admin]);
  getQueryClient().clear();
  window.location.assign(ADMIN_LOGIN_PATH);
}
