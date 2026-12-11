import type { MessageKey } from "@doc-era/i18n";
import { getMessages, negotiateAcceptLanguage, resolveLocale } from "@doc-era/i18n";
import { LOCALE_COOKIE } from "./locale-cookie";

/**
 * The JSON messages the proxy route and the middleware answer with themselves
 * (the API's own messages are translated by the API from Accept-Language).
 */
const KEYS = {
  notFound: "portal.proxy.notFound",
  unavailable: "portal.proxy.unavailable",
  invalidRequest: "portal.proxy.invalidRequest",
} satisfies Record<string, MessageKey>;

type Req = {
  cookies: { get(name: string): { value: string } | undefined };
  headers: { get(name: string): string | null };
};

/** Same order as src/i18n/request.ts: NEXT_LOCALE cookie, Accept-Language, pt-BR. */
export function proxyMessage(request: Req, which: keyof typeof KEYS): string {
  const locale = resolveLocale(
    request.cookies.get(LOCALE_COOKIE)?.value,
    negotiateAcceptLanguage(request.headers.get("accept-language")),
  );
  const [namespace, ...path] = KEYS[which].split(".");
  let node: unknown = (getMessages(locale) as Record<string, unknown>)[namespace];
  for (const part of path) node = (node as Record<string, unknown>)[part];
  return node as string;
}
