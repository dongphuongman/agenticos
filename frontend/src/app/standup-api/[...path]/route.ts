import type { NextRequest } from "next/server";

import { platformProxy } from "@/lib/platform-proxy";

/**
 * `/standup-api/<view>` for the vendored standup UI, forwarded to
 * `/api/v1/standup/<view>`.
 *
 * The static page under `/standup-ui` calls these from the console's own origin,
 * so the session cookie rides along. Only the three read views the board uses
 * are forwarded; anything else is a 404 here, never a request the backend sees.
 */
const VIEWS = new Set(["board", "current", "session"]);

const { GET: forward } = platformProxy({ mount: { from: "/standup-api", to: "/standup" } });

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await params;
  const [view] = path;
  if (path.length !== 1 || view === undefined || !VIEWS.has(view)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return forward(request);
}
