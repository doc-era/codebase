import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Assinatura Digital ICP Brasil | Doc Era",
  description:
    "O que é a ICP-Brasil, a diferença entre assinatura digital e eletrônica, os tipos de certificado (e-CPF, e-CNPJ, A1 e A3) e como funciona a assinatura de documentos no Doc Era.",
  keywords: [
    "assinatura digital",
    "ICP Brasil",
    "certificado digital",
    "e-CPF",
    "e-CNPJ",
    "validade jurídica",
    "PAdES",
    "assinatura eletrônica",
    "documento digital",
    "Lei 14.063",
  ],
  openGraph: {
    title: "Assinatura Digital ICP Brasil | Doc Era",
    description:
      "Guia sobre assinatura digital e ICP-Brasil, e como funciona a assinatura de documentos no Doc Era.",
    type: "article",
    url: "https://www.docera.com.br/blog/assinatura-digital",
    images: [
      {
        url: "https://www.docera.com.br/og-image.png",
        width: 1200,
        height: 630,
        alt: "Assinatura Digital ICP Brasil - Doc Era",
      },
    ],
    publishedTime: "2024-11-07T00:00:00Z",
    authors: ["Doc Era"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Assinatura Digital ICP Brasil | Doc Era",
    description:
      "Guia sobre assinatura digital e ICP-Brasil, e como funciona a assinatura de documentos no Doc Era.",
    images: ["https://www.docera.com.br/twitter-image.png"],
  },
  alternates: {
    canonical: "https://www.docera.com.br/blog/assinatura-digital",
  },
};

export default function BlogAssinaturaDigitalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

