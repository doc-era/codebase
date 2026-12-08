"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  ADMIN_CHANGED_EVENT,
  getStoredAdminRaw,
  parseStoredAdmin,
  SESSION_KEYS,
  type StoredAdmin,
} from "@/lib/session";

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SESSION_KEYS.admin) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(ADMIN_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(ADMIN_CHANGED_EVENT, onChange);
  };
}

const getServerSnapshot = () => null;

/**
 * The logged-in back-office admin saved at login (kept in sync by
 * setStoredAdmin and across tabs). Returns null on the server, during
 * hydration, when logged out, or if the stored value is malformed, so
 * callers never crash on bad storage.
 */
export function useCurrentAdmin(): StoredAdmin | null {
  // Subscribe to the raw string (stable between renders), then parse once.
  const raw = useSyncExternalStore(subscribe, getStoredAdminRaw, getServerSnapshot);
  return useMemo(() => parseStoredAdmin(raw), [raw]);
}
