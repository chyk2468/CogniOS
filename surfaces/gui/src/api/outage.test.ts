import { afterEach, expect, it, vi } from "vitest";
import { getSessions } from "./sessions";

afterEach(() => vi.unstubAllGlobals());

it("reports a server outage instead of returning an empty session list", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
  await expect(getSessions()).rejects.toThrow("500");
});
