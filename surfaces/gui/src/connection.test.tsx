// What keeps the app attached to its server: session credentials, socket reconnects, start-up
// retries, and the sign-in gate noticing an expired session.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getHealth, Session } from "./api";
import { openWebSocket, setSessionToken } from "./api/client";
import { AuthProvider, useAuth } from "./auth/AuthContext";

class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = FakeSocket.CONNECTING;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onopen: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  send = vi.fn();
  close = vi.fn();
  constructor(
    readonly url: string,
    readonly protocols?: string[],
  ) {
    FakeSocket.all.push(this);
  }
  open() {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.();
  }
  drop(code: number) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const USER = { id: 1, full_name: "Test User", username: "test", email: "t@example.com" };
const reply = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  vi.stubGlobal("WebSocket", FakeSocket);
});
afterEach(() => {
  cleanup();
  setSessionToken(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("session credentials", () => {
  it("are sent explicitly by the desktop app and never by a browser", async () => {
    setSessionToken("sid");
    const seen: Headers[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      seen.push(new Headers(init.headers));
      return reply(200, {});
    });
    await getHealth();
    openWebSocket("ws://x");
    expect(seen[0].get("X-CogniOS-Session")).toBeNull();
    expect(FakeSocket.all[0].protocols).toBeUndefined();

    vi.stubGlobal("__TAURI__", {});
    await getHealth();
    openWebSocket("ws://x");
    expect(seen[1].get("X-CogniOS-Session")).toBe("sid");
    expect(FakeSocket.all[1].protocols).toEqual(["cognios", "session.sid"]);
  });
});

describe("session socket", () => {
  const start = () => {
    const handlers = { onEvent: vi.fn(), onReconnect: vi.fn() };
    return { handlers, session: new Session("s1", "", "cogniwork", handlers) };
  };

  it("reconnects with backoff after a drop and reports it", () => {
    const { handlers } = start();
    FakeSocket.all[0].open();
    expect(handlers.onReconnect).not.toHaveBeenCalled();
    FakeSocket.all[0].drop(1006);
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.all[1].drop(1006);
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2); // the second wait is longer
    vi.advanceTimersByTime(1000);
    FakeSocket.all[2].open();
    expect(handlers.onReconnect).toHaveBeenCalledOnce();
  });

  it("stays closed after a normal close or close()", () => {
    start();
    FakeSocket.all[0].drop(1000);
    const { session } = start();
    FakeSocket.all[1].drop(1006);
    session.close();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(2);
  });
});

describe("AuthProvider", () => {
  const Status = () => <p>{useAuth().state.status}</p>;
  const mount = async () => {
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    await act(() => vi.advanceTimersByTimeAsync(0));
  };

  it("waits for a slow server, says so, then signs in without a reload", async () => {
    let up = false;
    vi.stubGlobal("fetch", async () => {
      if (!up) throw new TypeError("Failed to fetch");
      return reply(200, { authenticated: true, user: USER });
    });
    await mount();
    expect(screen.getByText("loading")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.getByText("unreachable")).toBeTruthy();
    up = true;
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByText("authenticated")).toBeTruthy();
  });

  it("returns to sign-in when a request finds the session expired", async () => {
    let signedIn = true;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("/v1/auth/me")) return reply(200, { authenticated: signedIn, user: USER });
      return reply(signedIn ? 200 : 401, {});
    });
    await mount();
    expect(screen.getByText("authenticated")).toBeTruthy();
    signedIn = false;
    await act(async () => {
      await getHealth();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("unauthenticated")).toBeTruthy();
  });
});
