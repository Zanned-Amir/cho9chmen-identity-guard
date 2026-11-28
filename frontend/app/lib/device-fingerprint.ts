const STORAGE_KEY = "device_fingerprint";

/**
 * A persistent, random per-browser identifier — not a true device/canvas
 * fingerprint. Generated once and cached in localStorage so the same
 * browser sends the same value on every request, letting the backend
 * recognize "have we seen this device before for this user" (see
 * Session.device_fingerprint / AuthService.isNewDeviceForUser). Guarded for
 * SSR since this can be imported in server-rendered modules.
 */
export function getDeviceFingerprint(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;

    const fingerprint = crypto.randomUUID();
    window.localStorage.setItem(STORAGE_KEY, fingerprint);
    return fingerprint;
  } catch {
    // Private browsing / storage disabled — fall back to no fingerprint
    // rather than breaking the request.
    return null;
  }
}
