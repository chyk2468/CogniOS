import { defineConfig, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Mirror `cogniwork.secrets.state_dir()` so dev reads the same token file as the server. */
function resolveStateDir(): string {
  const override = process.env.COGNIWORK_STATE_DIR || process.env.COWORKER_STATE_DIR;
  if (override) return override;
  const configBase =
    process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir())
      : path.join(os.homedir(), ".config");
  const newDir = path.join(configBase, "cogniwork");
  const legacyDir = path.join(configBase, "coworker");
  try {
    if (fs.existsSync(legacyDir) && !fs.existsSync(newDir)) return legacyDir;
  } catch {
    /* fall through */
  }
  return newDir;
}

function readSidecarToken(state: string, port = 8765): string {
  const configBase = path.dirname(state);
  const dirs = [state];
  const legacy = path.join(configBase, "coworker");
  const modern = path.join(configBase, "cogniwork");
  if (!dirs.includes(legacy)) dirs.push(legacy);
  if (!dirs.includes(modern)) dirs.push(modern);
  for (const dir of dirs) {
    try {
      return fs.readFileSync(path.join(dir, `sidecar-${port}.token`), "utf8").trim();
    } catch {
      /* try next */
    }
  }
  return "";
}

/** Authenticate proxied calls with the sidecar's current launch token. It is read per request,
 * because every server restart mints a new one, and stays in this process: the page never sees it.
 * Requests another site's page makes to this dev server are forwarded without the token. */
function authenticated(target: string, ws = false): ProxyOptions {
  const sameSite = (headers: { origin?: string; host?: string }) =>
    !headers.origin || headers.origin.split("://")[1] === headers.host;
  return {
    target,
    ws,
    changeOrigin: true,
    configure: (proxy) => {
      const sign = (
        proxyReq: { setHeader: (name: string, value: string) => void },
        req: { headers: { origin?: string; host?: string } },
      ) => {
        const token = sameSite(req.headers) && readSidecarToken(resolveStateDir());
        if (token) proxyReq.setHeader("X-CogniOS-Token", token);
      };
      proxy.on("proxyReq", sign);
      proxy.on("proxyReqWs", sign);
    },
  };
}

// `base: "./"` makes built asset URLs relative, so the bundle loads from the `tauri://`
// origin in the desktop shell (absolute `/assets` 404s there); a server-hosted build is
// unaffected. Dev runs on a fixed port (1420) with strictPort so the Tauri webview always
// loads the vite instance Tauri itself spawns (a drifting port would make the window load a
// stale/other server). `tauri.conf.json` devUrl must match this.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    port: 1420,
    strictPort: true,
    proxy: {
      "/v1": authenticated("http://127.0.0.1:8765"),
      "/ws": authenticated("ws://127.0.0.1:8765", true),
    },
  },
  // Tauri CLI looks for these; harmless for the browser build.
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_"],
});
