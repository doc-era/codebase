import Script from "next/script";

interface StructuredDataProps {
  data: Record<string, unknown>;
}

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <Script
      id="structured-data"
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data),
      }}
    />
  );
}

// Organization Schema
export const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Doc Era",
  url: "https://www.docera.com.br",
  logo: "https://www.docera.com.br/logo/base/full/base_logo_transparent_background.png",
  description: "Sistema de gestão documental para PMEs",
  address: {
    "@type": "PostalAddress",
    addressCountry: "BR",
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    availableLanguage: "Portuguese",
  },
};

// WebSite Schema
export const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Doc Era",
  url: "https://www.docera.com.br",
  description: "Sistema de gestão documental para pequenas e médias empresas",
  publisher: {
    "@type": "Organization",
    name: "Doc Era",
  },
  potentialAction: {
    "@type": "SearchAction",
    target: "https://www.docera.com.br/search?q={search_term_string}",
    "query-input": "required name=search_term_string",
  },
};

// SoftwareApplication Schema
export const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Doc Era",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web Browser",
  description:
    "Sistema completo de gestão documental para pequenas e médias empresas",
  url: "https://www.docera.com.br",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "BRL",
    description: "Teste grátis disponível",
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: "4.8",
    ratingCount: "150",
  },
  author: {
    "@type": "Organization",
    name: "Doc Era",
  },
};

// BreadcrumbList Schema
export const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://www.docera.com.br",
    },
  ],
};
