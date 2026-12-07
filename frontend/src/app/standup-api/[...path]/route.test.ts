/**
 * @vitest-environment node
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const BACKEND = "http://localhost:8000";

function call(url: string, init: { token?: string; headers?: Record<string, string> } = {}) {
  const { token = "tok", headers } = init;
  const req = new NextRequest(new Request(`http://localhost:3000${url}`, { headers }));
  if (token) req.cookies.set("agenticos_access_token", token);
  const path = new URL(req.url).pathname.replace(/^\/standup-api\//, "").split("/");
  return GET(req, { params: Promise.resolve({ path }) });
}

function backendReplies(body: string | null, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return {
    forwarded() {
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      return { url: url as string, headers: (init as { headers: Record<string, string> }).headers };
    },
    calls: () => fetchMock.mock.calls.length,
  };
}

describe("standup-api proxy", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["board", "current", "session"])(
    "forwards %s with its query to the backend's standup route",
    async (view) => {
      const backend = backendReplies('{"ok":true}');

      const response = await call(`/standup-api/${view}?id=r-1&after=3`);

      expect(backend.forwarded().url).toBe(`${BACKEND}/api/v1/standup/${view}?id=r-1&after=3`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );

  it("sends the session's token and the active organization", async () => {
    const backend = backendReplies("{}");

    await call("/standup-api/board", {
      token: "secret-token",
      headers: { "X-Organization-Id": "org-1" },
    });

    expect(backend.forwarded().headers.Authorization).toBe("Bearer secret-token");
    expect(backend.forwarded().headers["X-Organization-Id"]).toBe("org-1");
  });

  it("refuses without a session instead of asking the backend", async () => {
    const backend = backendReplies("{}");

    const response = await call("/standup-api/board", { token: "" });

    expect(response.status).toBe(401);
    expect(backend.calls()).toBe(0);
  });

  it.each(["/standup-api/runs", "/standup-api/board/extra", "/standup-api/..%2Fruns"])(
    "answers %s with a 404 and never reaches the backend",
    async (url) => {
      const backend = backendReplies("{}");

      const response = await call(url);

      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(backend.calls()).toBe(0);
    },
  );

  it("passes the backend's refusal through with its status and body", async () => {
    backendReplies('{"detail":"Missing permission runs:view"}', 403);

    const response = await call("/standup-api/current?id=r-1");

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ detail: "Missing permission runs:view" });
  });
});
