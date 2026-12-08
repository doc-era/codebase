"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/de";
import { TextPage } from "@/components/public/TextPage";
import { StructuredData } from "@/components/seo/structured-data";
import { useCTAButtonClick } from "../../../hooks/use-cta-button-click";
import { useGoogleAnalytics } from "../../../hooks/use-google-analytics";

const URL = "https://www.docera.com.br/blog/assinatura-digital";

const FAQ = [
  {
    question: "A assinatura digital tem validade jurídica?",
    answer:
      "Sim. Assinaturas feitas com certificado ICP-Brasil têm validade jurídica equiparada à assinatura em papel, conforme a Medida Provisória 2.200-2/2001. A Lei 14.063/2020 também reconhece outros níveis de assinatura eletrônica, com exigências diferentes conforme o tipo de documento.",
  },
  {
    question: "Qual a diferença entre assinatura digital e eletrônica?",
    answer:
      "Assinatura eletrônica é qualquer forma de assinar em meio digital. Assinatura digital é um tipo de assinatura eletrônica que usa criptografia e um certificado digital para garantir quem assinou e que o documento não mudou depois.",
  },
  {
    question: "Preciso de certificado ICP-Brasil?",
    answer:
      "Depende do documento. Alguns atos e órgãos públicos exigem certificado ICP-Brasil. Para muitos contratos e documentos internos, uma assinatura eletrônica com confirmação de identidade e registro de evidências é suficiente. Na dúvida, consulte o jurídico da sua empresa.",
  },
  {
    question: "Como verificar um documento assinado pelo Doc Era?",
    answer:
      "Acesse a página de validação do Doc Era e envie o PDF assinado, ou digite o código de verificação que aparece nele. A página mostra quem assinou, quando, e se o documento foi alterado depois da assinatura.",
  },
];

const articleSchema = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Assinatura digital e ICP-Brasil: o que sua empresa precisa saber",
  description:
    "O que é a ICP-Brasil, a diferença entre assinatura digital e eletrônica, os tipos de certificado e como funciona a assinatura de documentos no Doc Era.",
  image: "https://www.docera.com.br/og-image.png",
  datePublished: "2024-11-07T00:00:00Z",
  dateModified: "2026-12-03T00:00:00Z",
  author: { "@type": "Organization", name: "Doc Era", url: "https://www.docera.com.br" },
  publisher: {
    "@type": "Organization",
    name: "Doc Era",
    logo: { "@type": "ImageObject", url: "https://www.docera.com.br/logo/docera/wordmark-navy.png" },
  },
  mainEntityOfPage: { "@type": "WebPage", "@id": URL },
  articleSection: "Assinatura eletrônica",
  keywords: "assinatura digital, assinatura eletrônica, ICP Brasil, certificado digital, e-CPF, e-CNPJ, PAdES",
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Início", item: "https://www.docera.com.br" },
    { "@type": "ListItem", position: 2, name: "Assinatura digital e ICP-Brasil", item: URL },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
};

export default function AssinaturaDigitalBlog() {
  const { trackCTAClick, trackTrialStart, trackPageView } = useGoogleAnalytics();
  useEffect(() => {
    trackPageView("Assinatura Digital ICP Brasil - Doc Era");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { handleCTAButtonClick } = useCTAButtonClick(() => {
    trackCTAClick("Começar Trial Grátis", "assinatura-digital-blog");
    trackTrialStart();
  });

  return (
    <>
      <StructuredData data={articleSchema} />
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={faqSchema} />

      <TextPage title="Assinatura digital e ICP-Brasil: o que sua empresa precisa saber" meta="Guia · Atualizado em 3 de dezembro de 2026">
        <p>
          Contratos, aditivos, políticas internas: cada vez mais documentos são assinados sem papel. Este guia explica
          o que é a ICP-Brasil, a diferença entre assinatura digital e eletrônica, os tipos de certificado e como a
          assinatura funciona no Doc Era.
        </p>

        <section>
          <h2>O que é a ICP-Brasil</h2>
          <p>
            A Infraestrutura de Chaves Públicas Brasileira (ICP-Brasil) é o sistema oficial de certificação digital do
            país, criado pela Medida Provisória 2.200-2/2001. Ela organiza uma cadeia de confiança:
          </p>
          <ul>
            <li>
              <strong>AC-Raiz</strong>, mantida pelo ITI, no topo da cadeia;
            </li>
            <li>
              <strong>Autoridades certificadoras</strong> (como Serpro e Certisign), credenciadas por ela;
            </li>
            <li>
              <strong>Certificados</strong> emitidos para pessoas (e-CPF) e empresas (e-CNPJ).
            </li>
          </ul>
          <p>
            Um documento assinado com certificado ICP-Brasil tem validade jurídica equiparada à do documento em papel
            assinado à mão.
          </p>
        </section>

        <section>
          <h2>Assinatura eletrônica ou digital?</h2>
          <p>
            <strong>Assinatura eletrônica</strong> é o termo amplo: qualquer forma de manifestar concordância em meio
            digital. A Lei 14.063/2020 define níveis (simples, avançada e qualificada) e quando cada um é exigido.
          </p>
          <p>
            <strong>Assinatura digital</strong> é a que usa criptografia e certificado digital. Ela garante três coisas:
          </p>
          <ul>
            <li>
              <strong>Integridade:</strong> o documento não foi alterado depois de assinado;
            </li>
            <li>
              <strong>Autenticidade:</strong> dá para comprovar quem assinou;
            </li>
            <li>
              <strong>Não repúdio:</strong> quem assinou não consegue negar depois.
            </li>
          </ul>
        </section>

        <section>
          <h2>Como a assinatura digital funciona</h2>
          <ol>
            <li>
              O documento passa por um algoritmo (SHA-256) que gera um <strong>hash</strong>, uma espécie de impressão
              digital. Qualquer alteração no arquivo muda o hash por completo.
            </li>
            <li>O hash é criptografado com a chave privada de quem assina.</li>
            <li>
              Qualquer pessoa pode conferir a assinatura com a chave pública: se o hash bater, o documento está intacto.
            </li>
          </ol>
          <p>
            Em PDFs, o padrão internacional para incorporar assinaturas é o <strong>PAdES</strong>, que permite verificar
            o documento em diferentes leitores e sistemas.
          </p>
        </section>

        <section>
          <h2>Tipos de certificado</h2>
          <p>
            O <strong>e-CPF</strong> é ligado a uma pessoa e o <strong>e-CNPJ</strong> a uma empresa. Os dois existem em
            duas formas:
          </p>
          <ul>
            <li>
              <strong>A1:</strong> um arquivo (PFX/P12) instalado no computador, normalmente válido por 1 ano. Mais
              prático para uso em sistemas.
            </li>
            <li>
              <strong>A3:</strong> fica em cartão ou token físico, com validade de 1 a 5 anos. Não pode ser copiado, mas
              exige o dispositivo na hora de assinar.
            </li>
          </ul>
        </section>

        <section>
          <h2>Como é a assinatura no Doc Era hoje</h2>
          <ul>
            <li>Você pede assinaturas a pessoas de dentro e de fora da empresa, em ordem ou todas ao mesmo tempo.</li>
            <li>
              Quem é de fora recebe um link por e-mail e confirma o acesso com um código de 6 dígitos. Antes de assinar,
              confirma a identidade com uma foto do documento e uma selfie.
            </li>
            <li>
              Quando todos assinam, o Doc Era gera o PDF assinado (PAdES), com uma página que lista as assinaturas e o
              código de verificação, e envia o link de download a cada pessoa.
            </li>
            <li>
              Cada passo fica registrado na auditoria: quem abriu, pediu código, confirmou identidade e assinou, com data,
              hora e endereço IP.
            </li>
            <li>
              Qualquer pessoa pode conferir o documento na <Link href="/validate">página de validação</Link>.
            </li>
          </ul>
          <p>
            Assinatura com certificado ICP-Brasil (e-CPF e e-CNPJ) está nos planos e ainda não está disponível. Se ela é
            essencial para você, <Link href="/#contato">fale com a gente</Link>.
          </p>
        </section>

        <section>
          <h2>Perguntas frequentes</h2>
          {FAQ.map((f) => (
            <div key={f.question}>
              <h3>{f.question}</h3>
              <p>{f.answer}</p>
            </div>
          ))}
        </section>

        <section className="not-prose rounded-de-lg border border-de-border bg-de-surface p-6">
          <h2 className="m-0">Teste a assinatura no Doc Era</h2>
          <p className="mt-2 mb-4">30 dias grátis, sem cartão de crédito.</p>
          <button type="button" onClick={handleCTAButtonClick} className={buttonClass({ variant: "primary", size: "lg" })}>
            Começar teste grátis
            <ArrowRight strokeWidth={1.75} aria-hidden="true" />
          </button>
        </section>
      </TextPage>
    </>
  );
}
