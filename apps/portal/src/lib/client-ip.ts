/**
 * Address of the browser that called the portal, as reported by the edge in
 * front of it: Vercel sets `x-real-ip` and overwrites `x-forwarded-for`;
 * locally Caddy replaces `x-forwarded-for` with the client address. Only the
 * first `x-forwarded-for` entry is used (the hop the edge received).
 */
export function clientIpFrom(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || null;
}
