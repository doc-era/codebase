/**
 * Per-browser UI preferences (e.g. a collapsed card). Never throws: storage
 * may be missing (server render) or blocked (private mode, disabled cookies).
 * Session data lives in lib/session.ts, not here.
 */
export function readPref(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Preference just won't persist.
  }
}
