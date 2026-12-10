import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

// Self-hosted (same files as the web app) so builds never need Google Fonts.
const archivo = localFont({
  variable: "--font-archivo",
  src: "./fonts/archivo-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
});

const plexSans = localFont({
  variable: "--font-plex-sans",
  src: "./fonts/ibm-plex-sans-latin-wght-normal.woff2",
  weight: "100 700",
  display: "swap",
});

const plexMono = localFont({
  variable: "--font-plex-mono",
  src: [
    { path: "./fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500" },
  ],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  const title = t("portal.metadata.title");
  return {
    title: { default: title, template: `%s | ${title}` },
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Resolved in src/i18n/request.ts (NEXT_LOCALE cookie, then Accept-Language).
  // The API client sends this <html lang> as Accept-Language.
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable} antialiased`}>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
