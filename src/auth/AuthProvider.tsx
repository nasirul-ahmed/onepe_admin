import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "../api/cms";
import { isSessionRefused, refreshAccessToken, setAccessToken, setSessionEndedHandler } from "../api/client";
import type { CmsRole, CmsUser } from "../api/types";

/** `unreachable`: the session could not be checked (offline, server down, rate-limited); it may still be valid. */
type Status = "restoring" | "unreachable" | "signedOut" | "signedIn";

interface AuthState {
  status: Status;
  user: CmsUser | null;
  /** Shown on the sign-in page after the session ended on its own (expired, revoked, account changed). */
  notice: string | null;
  completeSignIn: (accessToken: string, user: CmsUser) => void;
  signOut: () => Promise<void>;
  hasRole: (...roles: CmsRole[]) => boolean;
  retryRestore: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Restores the session from the refresh cookie on load, and owns the signed-in user. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("restoring");
  const [user, setUser] = useState<CmsUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const endSession = useCallback((message: string | null) => {
    setAccessToken(null);
    setUser(null);
    setNotice(message);
    setStatus("signedOut");
  }, []);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setSessionEndedHandler(() => endSession("Your session ended. Sign in again."));
    let cancelled = false;
    setStatus("restoring");
    refreshAccessToken()
      .then(() => authApi.me())
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus("signedIn");
      })
      .catch((error) => {
        if (cancelled) return;
        // No cookie, or the server refused it: show sign-in. Anything else: the session may be fine, offer a retry.
        if (isSessionRefused(error)) endSession(null);
        else setStatus("unreachable");
      });
    return () => {
      cancelled = true;
    };
  }, [endSession, attempt]);
  const retryRestore = useCallback(() => setAttempt((n) => n + 1), []);

  const completeSignIn = useCallback((accessToken: string, signedIn: CmsUser) => {
    setAccessToken(accessToken);
    setUser(signedIn);
    setNotice(null);
    setStatus("signedIn");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Local state is cleared even if the request fails; the server-side session then lapses on its own.
      endSession(null);
    }
  }, [endSession]);

  const hasRole = useCallback((...roles: CmsRole[]) => !!user && roles.includes(user.role), [user]);

  const value = useMemo(
    () => ({ status, user, notice, completeSignIn, signOut, hasRole, retryRestore }),
    [status, user, notice, completeSignIn, signOut, hasRole, retryRestore],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Who may edit content (the server enforces the same rule; this only hides controls). */
export const EDITOR_ROLES: CmsRole[] = ["super_admin", "admin", "editor"];
