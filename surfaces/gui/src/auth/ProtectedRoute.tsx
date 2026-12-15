import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getAuthStatus } from "../api/auth";
import { useAuth } from "./AuthContext";

function Waiting({ unreachable }: { unreachable: boolean }) {
  return (
    <div
      className="min-h-screen grid place-items-center bg-bg text-muted text-[13px]"
      role="status"
    >
      {unreachable
        ? "Can't reach the CogniOS server. Make sure it is running; this page keeps retrying."
        : "Starting CogniOS…"}
    </div>
  );
}

/** Whether the owner account can still be created. Null until the server has answered. */
function useSignupAllowed(): boolean | null {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const ask = () =>
      getAuthStatus()
        .then((s) => {
          if (!stopped) setAllowed(s.signup_allowed);
        })
        .catch(() => {
          if (!stopped) timer = window.setTimeout(ask, 1000);
        });
    void ask();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, []);
  return allowed;
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();

  if (state.status === "loading" || state.status === "unreachable") {
    return <Waiting unreachable={state.status === "unreachable"} />;
  }

  if (state.status !== "authenticated") {
    return <Navigate to="/signin" replace />;
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();

  if (state.status === "loading" || state.status === "unreachable") {
    return <Waiting unreachable={state.status === "unreachable"} />;
  }

  if (state.status === "authenticated") {
    return <Navigate to="/chat" replace />;
  }

  return <>{children}</>;
}

export function SignUpRoute({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();
  const allowed = useSignupAllowed();

  if (state.status === "loading" || state.status === "unreachable" || allowed === null) {
    return <Waiting unreachable={state.status === "unreachable"} />;
  }

  if (state.status === "authenticated") {
    return <Navigate to="/chat" replace />;
  }

  if (!allowed) {
    return <Navigate to="/signin" replace />;
  }

  return <>{children}</>;
}

export function RootRedirect() {
  const { state } = useAuth();
  const signupAllowed = useSignupAllowed();

  if (state.status === "loading" || state.status === "unreachable" || signupAllowed === null) {
    return <Waiting unreachable={state.status === "unreachable"} />;
  }

  if (state.status === "authenticated") {
    return <Navigate to="/chat" replace />;
  }

  return <Navigate to={signupAllowed ? "/signup" : "/signin"} replace />;
}
