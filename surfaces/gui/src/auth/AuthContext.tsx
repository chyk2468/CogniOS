import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getAuthMe,
  signOut as apiSignOut,
  type AuthState,
  type AuthUser,
} from "../api/auth";
import { SESSION_EXPIRED, setSessionToken } from "../api/client";

const RETRY_MS = 1000;
// The desktop app opens before its server has finished booting, which can take a while on a
// cold start. Past this many tries, say so instead of spinning; retrying continues.
const TRIES_BEFORE_UNREACHABLE = 25;

type AuthContextValue = {
  state: AuthState;
  refresh: () => Promise<void>;
  setUser: (user: AuthUser) => void;
  signOut: () => Promise<void>;
  clearAccount: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const currentRun = useRef(0); // a newer refresh, sign-in or sign-out supersedes this one

  const refresh = useCallback(async () => {
    const run = ++currentRun.current;
    for (let attempt = 1; ; attempt++) {
      const next = await getAuthMe().catch(() => null);
      if (run !== currentRun.current) return;
      if (next) {
        setState(next);
        return;
      }
      if (attempt >= TRIES_BEFORE_UNREACHABLE) {
        // A signed-in user keeps their open conversation through a server restart.
        setState((cur) => (cur.status === "authenticated" ? cur : { status: "unreachable" }));
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      if (run !== currentRun.current) return;
    }
  }, []);

  useEffect(() => {
    const recheck = () => void refresh();
    recheck();
    window.addEventListener(SESSION_EXPIRED, recheck);
    return () => {
      currentRun.current++;
      window.removeEventListener(SESSION_EXPIRED, recheck);
    };
  }, [refresh]);

  const settle = useCallback((next: AuthState) => {
    currentRun.current++;
    setState(next);
  }, []);

  const setUser = useCallback((user: AuthUser) => {
    settle({ status: "authenticated", user });
  }, [settle]);

  const signOut = useCallback(async () => {
    await apiSignOut().catch(() => {});
    setSessionToken(null);
    settle({ status: "unauthenticated" });
  }, [settle]);

  const clearAccount = useCallback(() => {
    localStorage.removeItem("ocw:inbox-unlocked");
    setSessionToken(null);
    settle({ status: "unauthenticated" });
  }, [settle]);

  const value = useMemo(
    () => ({ state, refresh, setUser, signOut, clearAccount }),
    [state, refresh, setUser, signOut, clearAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
