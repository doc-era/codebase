import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Assinatura Digital ICP Brasil | Doc Era",
  description:
    "Entenda como funciona a assinatura digital ICP Brasil e como usar o Doc Era para realizar assinaturas digitais com validade jurídica plena. Guia completo sobre certificados digitais, e-CPF, e-CNPJ e muito mais.",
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
      "Guia completo sobre assinaturas digitais ICP Brasil e como usar o Doc Era para assinar documentos com validade jurídica.",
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
      "Guia completo sobre assinaturas digitais ICP Brasil e como usar o Doc Era para assinar documentos com validade jurídica.",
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

