import { isTauri } from "../tauri";

// Endpoint resolution order: runtime-injected globals (Tauri sets `window.__COGNIWORK_HTTP__`
// for its dynamically-chosen sidecar port) → Vite env → the 127.0.0.1:8765 dev default.
// In browser dev, use same-origin URLs so the Vite proxy can forward cookies for auth.
export const httpBase = (): string => {
  if (isTauri()) {
    return (
      (globalThis as any).__COGNIWORK_HTTP__ ||
      (import.meta as any).env?.VITE_COGNIWORK_HTTP ||
      "http://127.0.0.1:8765"
    );
  }
  return "";
};

export const wsBase = (): string => {
  if (isTauri()) {
    return (
      (globalThis as any).__COGNIWORK_WS__ ||
      (import.meta as any).env?.VITE_COGNIWORK_WS ||
      "ws://127.0.0.1:8765"
    );
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}`;
};

export const apiToken = (): string =>
  (globalThis as any).__COGNIWORK_API_TOKEN__ ||
  (import.meta as any).env?.VITE_COGNIWORK_API_TOKEN ||
  "";

// The desktop webview is cross-site to the sidecar, so the browser drops its SameSite session
// cookie. There the server hands the session id over in the sign-in response and we send it
// explicitly. Browsers never see it: they keep using the HttpOnly cookie.
const SESSION_KEY = "cogniwork:session-token:v1";

const sessionToken = (): string => {
  if (!isTauri()) return "";
  try {
    return localStorage.getItem(SESSION_KEY) || "";
  } catch {
    return "";
  }
};

export const setSessionToken = (token: string | null): void => {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable: the user signs in again next launch */
  }
};

/** Fired when the server says the owner session is gone, so the app can return to sign-in. */
export const SESSION_EXPIRED = "cogniwork:session-expired";

// All local REST calls pass through this module wrapper applying launch authentication
export const fetch = async (
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> => {
  const headers = new Headers(init.headers);
  const token = apiToken();
  if (token) headers.set("X-CogniOS-Token", token);
  if (isTauri()) {
    headers.set("X-CogniOS-Session-Transport", "header");
    const session = sessionToken();
    if (session) headers.set("X-CogniOS-Session", session);
  }
  const res = await globalThis.fetch(input, { ...init, headers, credentials: "include" });
  if (res.status === 401 && !String(input).includes("/v1/auth/")) {
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  return res;
};

/** The response body. A failed request throws, so callers never mistake an outage for an empty list. */
export const readJson = async (res: Response): Promise<any> => {
  if (!res.ok) throw new Error(`The CogniOS server answered ${res.status}.`);
  return res.json();
};

export const openWebSocket = (url: string): WebSocket => {
  const credentials: string[] = [];
  const token = apiToken();
  if (token) credentials.push(token);
  const session = sessionToken();
  if (session) credentials.push(`session.${session}`);
  return credentials.length
    ? new WebSocket(url, ["cognios", ...credentials])
    : new WebSocket(url);
};
