import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

/**
 * One axios instance for the CMS API.
 *
 * The access token lives only in memory (15 min). The refresh token is an httpOnly cookie scoped to /cms/auth, so
 * page reloads restore the session through POST /cms/auth/refresh. A 401 from any other route triggers one shared
 * refresh and a single retry; if the refresh is refused, the session has ended and the app returns to sign-in.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
  withCredentials: true,
  timeout: 20_000,
});

let accessToken: string | null = null;
let onSessionEnded: () => void = () => undefined;
let refreshing: Promise<string> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** Called once by AuthProvider: what to do when the session cannot be renewed. */
export function setSessionEndedHandler(handler: () => void): void {
  onSessionEnded = handler;
}

/** Renews the access token from the refresh cookie. Concurrent callers share one request. */
export function refreshAccessToken(): Promise<string> {
  refreshing ??= api
    .post<{ accessToken: string }>("/cms/auth/refresh")
    .then((res) => {
      accessToken = res.data.accessToken;
      return accessToken;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  const isAuthRoute = config?.url?.startsWith("/cms/auth/") ?? false;
  if (error.response?.status !== 401 || !config || config._retried || isAuthRoute) throw error;

  config._retried = true;
  let token: string;
  try {
    token = await refreshAccessToken();
  } catch (refreshError) {
    // Only a refused refresh (401) means the session is over. A 429 or a network failure leaves it intact: the
    // call fails with its own error and the next attempt can still succeed.
    if (isSessionRefused(refreshError)) {
      accessToken = null;
      onSessionEnded();
    }
    throw error;
  }
  config.headers.Authorization = `Bearer ${token}`;
  return api(config);
});

/** True when the server refused the refresh cookie (expired, revoked, reused), as opposed to a transient failure. */
export function isSessionRefused(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

/** The backend's message for a failed call, or a plain fallback. Never shows raw stack traces or HTML. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "Can't reach the server. Check your connection and try again.";
    const data = error.response.data as { message?: unknown; errors?: FieldError[] } | undefined;
    const fields = Array.isArray(data?.errors) ? flattenFieldErrors(data.errors) : [];
    if (fields.length) return fields.slice(0, 3).join(" · ");
    if (typeof data?.message === "string" && data.message) return data.message;
    if (error.response.status === 403) return "Your role does not allow this action.";
    if (error.response.status === 429) return "Too many attempts. Wait a few minutes and try again.";
  }
  return fallback;
}

/** Backend validation errors (class-validator, formatted by NotValidClientError). */
interface FieldError {
  property: string;
  constraints?: Record<string, string>;
  children?: FieldError[];
}

function flattenFieldErrors(errors: FieldError[]): string[] {
  return errors.flatMap((e) => [
    ...Object.values(e.constraints ?? {}),
    ...(e.children ? flattenFieldErrors(e.children) : []),
  ]);
}
