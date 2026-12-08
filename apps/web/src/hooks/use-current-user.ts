"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  getStoredUserRaw,
  parseStoredUser,
  SESSION_KEYS,
  USER_CHANGED_EVENT,
  type StoredUser,
} from "@/lib/session";

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SESSION_KEYS.user) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(USER_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(USER_CHANGED_EVENT, onChange);
  };
}

const getServerSnapshot = () => null;

/**
 * The logged-in user saved at login (kept in sync by setStoredUser and across
 * tabs). Returns null on the server, during hydration, when logged out, or if
 * the stored value is malformed, so callers never crash on bad storage.
 */
export function useCurrentUser(): StoredUser | null {
  // Subscribe to the raw string (stable between renders), then parse once.
  const raw = useSyncExternalStore(subscribe, getStoredUserRaw, getServerSnapshot);
  return useMemo(() => parseStoredUser(raw), [raw]);
}

/** Display helpers that tolerate missing or empty names. */
export function getUserDisplayName(user: StoredUser | null): string {
  if (!user) return "";
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
}

export function getUserInitials(user: StoredUser | null): string {
  if (!user) return "U";
  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`;
  return (initials || user.email?.[0] || "U").toUpperCase();
}
