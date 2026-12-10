import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { getMessages, negotiateAcceptLanguage, resolveLocale } from "@doc-era/i18n";
import { LOCALE_COOKIE } from "./locale-cookie";

// No locale in URLs: the NEXT_LOCALE cookie wins, then the browser's
// Accept-Language, then pt-BR.
export default getRequestConfig(async () => {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const locale = resolveLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    negotiateAcceptLanguage(headerList.get("accept-language")),
  );
  return { locale, messages: getMessages(locale) };
});
