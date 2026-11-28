import {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  AxiosError,
  type AxiosResponse,
} from "axios";
import { toast } from "sonner";
import { getDeviceFingerprint } from "./device-fingerprint";

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

/**
 * Set while we know there is deliberately no session to refresh.
 *
 * Logging out clears the React Query cache, and every still-mounted query
 * refetches the instant its cache entry disappears. Those refetches 401
 * with "Authentication token is required" — one of the messages that
 * normally means "the access token aged out, go refresh it" — so the
 * interceptor dutifully POSTed /auth/c/refresh with a refresh cookie the
 * logout had just deleted, and logged a 401 for a session the user had
 * intentionally ended.
 *
 * A flag rather than reading the auth store: on a cold page load the
 * store is still "idle" while a perfectly good cookie exists, so gating
 * on store status would suppress refreshes that should happen.
 *
 * Mirrored into sessionStorage, and that is not belt-and-braces — it is
 * the whole point. A failed refresh sets this and then reloads the page,
 * which destroyed the in-memory flag it had just set: the guard against
 * looping was wiped by the very reload it caused, so a visitor holding a
 * stale refresh cookie reloaded forever and never saw a rendered page.
 * sessionStorage is what makes the suppression outlive the reload.
 */
let refreshSuppressed = false;

const REFRESH_SUPPRESSED_KEY = "auth:refresh-suppressed";

/** Wrapped: sessionStorage throws outright in some privacy modes, and a
 * storage failure must never take the interceptor down with it. */
function readSuppressedFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(REFRESH_SUPPRESSED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSuppressedFlag(suppressed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (suppressed) {
      window.sessionStorage.setItem(REFRESH_SUPPRESSED_KEY, "1");
    } else {
      window.sessionStorage.removeItem(REFRESH_SUPPRESSED_KEY);
    }
  } catch {
    // Storage unavailable — the in-memory flag still covers this page
    // view, which is the common case; only the cross-reload guard is lost.
  }
}

function isRefreshSuppressed(): boolean {
  return refreshSuppressed || readSuppressedFlag();
}

/** Mirrors MAINTENANCE_MODE_CODE on the backend (MaintenanceGuard). */
const MAINTENANCE_MODE_CODE = "MAINTENANCE_MODE";

// Every write across the whole app funnels through this one interceptor,
// so this is the one place that needs to know about the maintenance
// refusal — not every individual mutation's own onError. Throttled so a
// page that fires several mutations at once (a bulk action, a form saving
// more than one section) doesn't stack the same toast repeatedly.
let lastMaintenanceToastAt = 0;
const MAINTENANCE_TOAST_THROTTLE_MS = 4000;

/** Called by the logout mutation before it clears the query cache. */
export function suppressTokenRefresh(): void {
  refreshSuppressed = true;
  writeSuppressedFlag(true);
}

/** Called once a new session exists, so refresh works again. */
export function allowTokenRefresh(): void {
  refreshSuppressed = false;
  writeSuppressedFlag(false);
}

/**
 * Whether the server actually refused the refresh cookie, as opposed to
 * never having answered at all.
 *
 * Only an outright rejection ends a session. A dropped connection, a
 * timeout, a 502 while the backend restarts — those mean we do not know
 * yet. Treating them as "signed out" was the difference between a blip
 * the user never notices and being thrown to the home page mid-task with
 * a session that was still perfectly valid, and because the suppression
 * flag below is persisted, refreshing stayed dead for the rest of the tab
 * afterwards.
 */
function isSessionDefinitivelyOver(error: unknown): boolean {
  if (!(error instanceof AxiosError)) return false;

  const status = error.response?.status;
  // No response at all: never reached the server, so it refused nothing.
  if (status === undefined) return false;

  return status === 401 || status === 403;
}

/** Mirrors JwtRefreshAuthGuard: the request carried no refresh cookie. */
const MISSING_REFRESH_TOKEN_MESSAGE = "Refresh token is required";

function isMissingRefreshToken(error: unknown): boolean {
  if (!(error instanceof AxiosError)) return false;
  const data = error.response?.data as { message?: string } | undefined;
  return data?.message === MISSING_REFRESH_TOKEN_MESSAGE;
}

/**
 * The 401s that mean "the access token aged out", as opposed to a wrong
 * password or a forbidden resource. Matched by code: these used to be
 * compared against the guard's exact English sentences, so rewording one
 * on the server silently stopped every session from refreshing.
 */
const REFRESH_TRIGGER_CODES = [
  "ACCESS_TOKEN_EXPIRED",
  "ACCESS_TOKEN_MISSING",
  "ACCESS_TOKEN_INVALID",
  "AUTHENTICATION_FAILED",
];

/** The same four before they carried codes, for an API not yet redeployed. */
const REFRESH_TRIGGER_MESSAGES = [
  "Your session has expired. Please log in again",
  "Authentication token is required",
  "Authentication failed. Please provide a valid token",
  "Invalid authentication token",
];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

const setupRequestInterceptor = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      // Read by GetSessionData/DeviceFingerPrint on the backend to populate
      // Session.device_fingerprint — only meaningful on auth endpoints
      // (login/register/refresh), but harmless to send on every request
      // rather than threading it through each individual call site.
      const fingerprint = getDeviceFingerprint();
      if (fingerprint) {
        config.headers.set("x-device-fingerprint", fingerprint);
      }

      if (import.meta.env.DEV) {
        console.group(`🚀 [${config.method?.toUpperCase()}] ${config.url}`);
        console.log("Headers:", config.headers);
        console.log("Params: ", config.params);
        console.log("Body:   ", config.data);
        console.groupEnd();
      }

      return config;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    },
  );
};

const setupResponseInterceptor = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.response.use(
    (response: AxiosResponse) => {
      if (import.meta.env.DEV) {
        console.log("Response received:", {
          data: response.data,
          status: response.status,
        });
      }

      return response;
    },
    async (error: AxiosError) => {
      if (import.meta.env.DEV) {
        console.error("Error response:", {
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
          code: error.code,
          isNetworkError: !error.response,
        });
      }

      // Network errors (SSL, CORS, etc.) don't have a response
      if (!error.response) {
        if (import.meta.env.DEV) {
          console.error("Network error details:", {
            message: error.message,
            code: error.code,
            url: error.config?.url,
            method: error.config?.method,
          });
        }

        return Promise.reject(error);
      }

      const responseData = error.response?.data as
        | {
            message?: string;
            statusCode?: number;
            code?: string;
            details?: { code?: string };
          }
        | undefined;

      // AllExceptionsFilter flattens a thrown object: `.message` is lifted
      // to the top level as a plain string, and the whole thrown payload
      // is nested under `.details` — which production strips. The filter
      // now also lifts a structured `code` to the top level precisely so
      // checks like this one keep working on the deployed site; `.details`
      // is still read as the fallback for anything that predates that.
      const errorCode = responseData?.code ?? responseData?.details?.code;

      if (
        error.response?.status === 503 &&
        errorCode === MAINTENANCE_MODE_CODE
      ) {
        const now = Date.now();
        if (now - lastMaintenanceToastAt > MAINTENANCE_TOAST_THROTTLE_MS) {
          lastMaintenanceToastAt = now;
          toast.error("Mode maintenance actif", {
            description:
              responseData?.message ||
              "Seule la lecture est disponible tant que la maintenance est en cours.",
          });
        }

        return Promise.reject(error);
      }

      const originalRequest = error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

      // Only refresh on token-specific 401s — avoids triggering refresh
      // for unrelated 401s like wrong password or forbidden resources
      if (
        error.response?.status === 401 &&
        !originalRequest._retry &&
        !isRefreshSuppressed() &&
        (REFRESH_TRIGGER_CODES.includes(errorCode ?? "") ||
          REFRESH_TRIGGER_MESSAGES.includes(responseData?.message ?? ""))
      ) {
        if (isRefreshing) {
          // Another refresh is already in flight — queue this request
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then(() => axiosInstance(originalRequest))
            .catch((err) => Promise.reject(err));
        }

        isRefreshing = true;
        originalRequest._retry = true;

        try {
          // Refresh token is sent automatically via httpOnly cookie
          await axiosInstance.post("/auth/c/refresh");

          // New access token is set in cookies by the backend
          processQueue(null, null);

          // Retry all queued requests + the original one
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);

          // Anything short of an outright refusal leaves the session
          // alone: the request that triggered this still fails and React
          // Query retries it, but a moment of bad connectivity no longer
          // signs anyone out.
          if (!isSessionDefinitivelyOver(refreshError)) {
            return Promise.reject(refreshError);
          }

          // The server refused the cookie, so the session is genuinely
          // over. Without this, every subsequent 401 on the page would
          // start another doomed refresh — one failure per request instead
          // of one for the whole session. Persisted, so it also survives
          // the navigation below.
          suppressTokenRefresh();

          // No refresh cookie at all: a guest who never had a session here,
          // so there is no expired session to announce or to leave the page
          // for. The request simply fails as a guest's would.
          if (isMissingRefreshToken(refreshError)) {
            return Promise.reject(error);
          }

          toast.error("Session expirée", {
            description: "Reconnectez-vous pour continuer.",
          });

          // Only when there is somewhere to go. Assigning location.href
          // while already on that path is a reload, not a navigation, and
          // a reload restarts the page that just failed — which is how one
          // dead refresh cookie became an endless refresh loop on the home
          // page. Somewhere else, leaving a page that needs a session is
          // still the right move.
          if (
            typeof window !== "undefined" &&
            window.location.pathname !== "/"
          ) {
            window.location.href = "/";
          }
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(error);
    },
  );
};

export const setupInterceptors = (axiosInstance: AxiosInstance) => {
  setupRequestInterceptor(axiosInstance);
  setupResponseInterceptor(axiosInstance);
};
