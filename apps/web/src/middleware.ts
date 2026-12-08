import { NextResponse } from "next/server";
import { buildContentSecurityPolicy } from "@/lib/csp";

// Read with a computed key so the build never inlines a build-time value:
// these are set per environment at runtime (ECS task definition / compose).
function runtimeEnv(name: string): string | undefined {
  return process.env[name];
}

export function middleware() {
  const csp = buildContentSecurityPolicy({
    apiUrl: runtimeEnv("NEXT_PUBLIC_API_URL"),
    extraOrigins: runtimeEnv("CSP_EXTRA_ORIGINS"),
    isDev: process.env.NODE_ENV === "development",
  });

  const response = NextResponse.next();
  // CSP_REPORT_ONLY=true sends the policy without enforcing it (for rollout).
  const header =
    runtimeEnv("CSP_REPORT_ONLY") === "true"
      ? "Content-Security-Policy-Report-Only"
      : "Content-Security-Policy";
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
