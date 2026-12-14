import { useLocale, useTranslations } from "next-intl";
import { defaultLocale, type MessageKey } from "@doc-era/i18n";

/** Product slug -> translated name/description (the DB only has the pt-BR text). */
const PRODUCT_TEXT: Record<string, { name: MessageKey; description: MessageKey }> = {
  "gestao-de-documentos": {
    name: "public.products.gestaoDeDocumentos.name",
    description: "public.products.gestaoDeDocumentos.description",
  },
  "document-signer": {
    name: "public.products.documentSigner.name",
    description: "public.products.documentSigner.description",
  },
  "document-workflows": {
    name: "public.products.documentWorkflows.name",
    description: "public.products.documentWorkflows.description",
  },
  "customer-management": {
    name: "public.products.customerManagement.name",
    description: "public.products.customerManagement.description",
  },
};

type ProductText = { slug: string; name: string; description: string };

/**
 * Product names and descriptions for the active language. pt-BR and unknown
 * slugs show the DB text (admins can edit it); other languages use the catalog.
 */
export function useProductText() {
  const t = useTranslations();
  const locale = useLocale();
  const translated = (p: ProductText) => (locale === defaultLocale ? undefined : PRODUCT_TEXT[p.slug]);
  return {
    name: (p: ProductText) => {
      const text = translated(p);
      return text ? t(text.name) : p.name;
    },
    description: (p: ProductText) => {
      const text = translated(p);
      return text ? t(text.description) : p.description;
    },
  };
}
