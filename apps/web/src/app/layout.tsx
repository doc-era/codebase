import type { Metadata } from "next";
import {
  Archivo,
  Geist,
  Geist_Mono,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
} from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { PublicEnvScript } from "next-runtime-env";
import { GoogleMarketingTools } from "../components/marketing/google";
import { Toaster } from "../components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

// Doc Era design system faces (new UI): display, UI text and data.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="overflow-x-hidden">
      <head>
        <PublicEnvScript />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} ${plexSans.variable} ${plexMono.variable} antialiased w-full overflow-x-hidden`}
      >
        <GoogleMarketingTools />

        <Providers>{children}</Providers>

        <Toaster />
      </body>
    </html>
  );
}
