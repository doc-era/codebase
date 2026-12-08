import { NextResponse, type NextRequest } from "next/server";
import {
  buildContentSecurityPolicy,
  generateNonce,
  usesStrictCsp,
} from "@/lib/csp";

// Read with a computed key so the build never inlines a build-time value:
// these are set per environment at runtime (ECS task definition / compose).
function runtimeEnv(name: string): string | undefined {
  return process.env[name];
}

export function middleware(request: NextRequest) {
  // App routes get a per-request nonce (strict script-src); marketing pages
  // keep the allowlist + 'unsafe-inline' policy. See lib/csp.ts.
  const nonce = usesStrictCsp(request.nextUrl.pathname)
    ? generateNonce()
    : undefined;

  const csp = buildContentSecurityPolicy({
    apiUrl: runtimeEnv("NEXT_PUBLIC_API_URL"),
    extraOrigins: runtimeEnv("CSP_EXTRA_ORIGINS"),
    isDev: process.env.NODE_ENV === "development",
    nonce,
  });

  // CSP_REPORT_ONLY=true sends the policy without enforcing it (for rollout).
  const header =
    runtimeEnv("CSP_REPORT_ONLY") === "true"
      ? "Content-Security-Policy-Report-Only"
      : "Content-Security-Policy";

  let response: NextResponse;
  if (nonce) {
    // Next reads the nonce from the request's CSP header (either name) and
    // stamps it on its own scripts and on every next/script while rendering.
    // x-nonce is for server components that render a raw <script>.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(header, csp);
    requestHeaders.set("x-nonce", nonce);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  } else {
    response = NextResponse.next();
  }
  response.headers.set(header, csp);
  return response;
}

export const config = {
  runtime: "nodejs",
  // Documents only: skip static assets, image optimizer and prefetches.
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|ico|txt|xml|mjs|js|css|woff2?)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
