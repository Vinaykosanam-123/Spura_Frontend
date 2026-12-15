import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

const FORWARDED_REQ_HEADERS = [
  "accept",
  "authorization",
  "content-type",
  "cookie",
  "idempotency-key",
  "origin",
  "referer",
  "user-agent",
  "x-webhook-event-id",
  "x-webhook-signature",
] as const;

function resolveApiOrigin(): string {
  const raw =
    process.env.API_INTERNAL_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:4000";
  return raw.replace(/\/+$/, "");
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await context.params;
  const subPath = (path ?? []).map((seg) => encodeURIComponent(seg)).join("/");
  const upstreamUrl = `${resolveApiOrigin()}/api/v1/${subPath}${req.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARDED_REQ_HEADERS) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }

  // Ensure Origin is present on state-changing browser requests so Fastify CSRF check passes
  if (!headers.has("origin") && req.method !== "GET" && req.method !== "HEAD") {
    headers.set("origin", req.nextUrl.origin);
  }

  const forwardedFor =
    req.headers.get("x-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip");
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedProto) headers.set("x-forwarded-proto", forwardedProto);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method: req.method,
      headers,
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : "Backend API unreachable";
    return NextResponse.json(
      {
        code: "UPSTREAM_UNAVAILABLE",
        message: `Backend API is temporarily unreachable (${detail}).`,
      },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  const contentType = upstreamRes.headers.get("content-type");
  if (contentType) responseHeaders.set("content-type", contentType);
  const location = upstreamRes.headers.get("location");
  if (location) responseHeaders.set("location", location);
  const cacheControl = upstreamRes.headers.get("cache-control");
  responseHeaders.set("cache-control", cacheControl || "no-store");

  // Forward all Set-Cookie headers while stripping upstream Domain attributes so
  // first-party SameSite=Lax cookies bind cleanly to the frontend host.
  const setCookies =
    typeof upstreamRes.headers.getSetCookie === "function"
      ? upstreamRes.headers.getSetCookie()
      : [];
  for (const rawCookie of setCookies) {
    const sanitized = rawCookie.replace(/;\s*Domain=[^;]*/gi, "");
    responseHeaders.append("set-cookie", sanitized);
  }

  if (upstreamRes.status === 204 || upstreamRes.status === 304) {
    return new Response(null, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  }

  const respBody = await upstreamRes.arrayBuffer();
  return new Response(respBody, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
export const HEAD = handleProxy;
export const OPTIONS = handleProxy;
