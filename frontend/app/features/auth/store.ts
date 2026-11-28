import { create } from "zustand";
import type { Me } from "./api";
import { allowTokenRefresh } from "@/lib/interceptors";

export type AuthStatus = "idle" | "authenticated" | "guest";

interface AuthState {
  me: Me | null;
  status: AuthStatus;
  setMe: (me: Me | null) => void;
  clear: () => void;
}

// Client-side cache of the current user only — access/refresh tokens live
// exclusively in httpOnly cookies set by the backend, never in JS state.
export const useAuthStore = create<AuthState>((set) => ({
  me: null,
  status: "idle",
  setMe: (me) => {
    // A real session exists again (login, OTP, OAuth callback, or a page
    // load that hydrated from the cookie), so token refresh is useful
    // once more — logout had switched it off.
    if (me) allowTokenRefresh();
    set({ me, status: me ? "authenticated" : "guest" });
  },
  clear: () => set({ me: null, status: "guest" }),
}));
