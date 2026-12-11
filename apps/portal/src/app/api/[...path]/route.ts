import type { NextRequest } from "next/server";
import { slugFromHost } from "@/lib/slug-from-host";
import { clientIpFrom } from "@/lib/client-ip";
import { proxyMessage } from "@/i18n/proxy-messages";

// Server-side proxy to the API. The browser only talks to its own origin, so
// the session cookies the API sets belong to <slug>.<base domain> (the API
// sends them without a Domain attribute) and never need CORS. Only /portal/*
// on the API is reachable: the target path is always prefixed.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FORWARDED_REQUEST_HEADERS = [
  "cookie",
  "content-type",
  "x-csrf-token",
  "user-agent",
  "accept",
  "accept-language",
  "range",
];

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
  "content-range",
  "accept-ranges",
  "etag",
];

type Context = { params: Promise<{ path: string[] }> };

function notFound(request: NextRequest): Response {
  return Response.json({ message: proxyMessage(request, "notFound") }, { status: 404 });
}

async function proxy(request: NextRequest, context: Context): Promise<Response> {
  const apiUrl = process.env.API_INTERNAL_URL;
  const slug = slugFromHost(
    request.headers.get("host") ?? "",
    process.env.PORTAL_BASE_DOMAIN ?? "",
  );
  if (!slug) return notFound(request);
  if (!apiUrl) {
    return Response.json(
      { message: proxyMessage(request, "unavailable") },
      { status: 503 },
    );
  }

  const { path } = await context.params;
  if (path.some((segment) => segment === "." || segment === ".." || !segment)) {
    return Response.json({ message: proxyMessage(request, "invalidRequest") }, { status: 400 });
  }
  const target =
    `${apiUrl.replace(/\/+$/, "")}/portal/` +
    path.map(encodeURIComponent).join("/") +
    request.nextUrl.search;

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-portal-slug", slug);
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
  // Behind the ALB the API sees this server's address, so the API's rate
  // limits key on the browser's address sent here. The API only trusts it
  // together with the shared secret (never sent to the browser).
  const proxySecret = process.env.PORTAL_PROXY_SECRET;
  const clientIp = clientIpFrom(request.headers);
  if (proxySecret && clientIp) {
    headers.set("x-portal-client-ip", clientIp);
    headers.set("x-portal-proxy-secret", proxySecret);
  }

  const hasBody = !["GET", "HEAD"].includes(request.method);
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // Required by undici when streaming a request body
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
      cache: "no-store",
    } as RequestInit);
  } catch (error) {
    console.error("portal proxy: API unreachable", error);
    return Response.json({ message: proxyMessage(request, "unavailable") }, { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  // Every Set-Cookie, unchanged (headers.get would fold them into one line)
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
