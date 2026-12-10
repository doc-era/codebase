import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/components/providers";
import { PublicEnvScript } from "next-runtime-env";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { GoogleMarketingTools } from "../components/marketing/google";
import { Toaster } from "../components/ui/sonner";

// Doc Era design system faces (display, UI text and data), self-hosted from
// ./fonts (latin subset, SIL OFL; see the LICENSE files there) so builds never
// depend on Google Fonts being reachable.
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

export const metadata: Metadata = {
  title: {
    default: "Doc Era - Gestão Documental Inteligente para PMEs",
    template: "%s | Doc Era",
  },
  description:
    "Sistema completo de gestão documental para pequenas e médias empresas. Armazene, organize e compartilhe documentos com segurança. Conforme LGPD. Teste grátis.",
  keywords: [
    "gestão documental",
    "armazenamento documentos",
    "sistema gestão documentos",
    "LGPD",
    "documentos empresariais",
    "PME",
    "software gestão documental",
    "controle documentos LGPD",
  ],
  authors: [{ name: "Doc Era" }],
  creator: "Doc Era",
  publisher: "Doc Era",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://www.docera.com.br",
    siteName: "Doc Era",
    title: "Doc Era - Gestão Documental Inteligente",
    description:
      "Sistema completo de gestão documental para PMEs. Armazene, organize e compartilhe documentos com segurança.",
    images: [
      {
        url: "https://www.docera.com.br/og-image.png",
        width: 1200,
        height: 630,
        alt: "Doc Era - Gestão Documental",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Doc Era - Gestão Documental Inteligente",
    description: "Sistema completo de gestão documental para PMEs",
    images: ["https://www.docera.com.br/twitter-image.png"],
  },
  verification: {
    google: "código-verificação-google",
  },
  alternates: {
    canonical: "https://www.docera.com.br",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Resolved in src/i18n/request.ts (NEXT_LOCALE cookie, then Accept-Language).
  // The API client sends this <html lang> as Accept-Language.
  const locale = await getLocale();

  return (
    <html lang={locale} className="overflow-x-hidden">
      <head>
        <PublicEnvScript />
      </head>
      <body
        className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable} antialiased w-full overflow-x-hidden`}
      >
        <GoogleMarketingTools />

        <NextIntlClientProvider>
          <Providers>{children}</Providers>

          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
