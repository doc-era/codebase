"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Shield,
  FileCheck,
  Users,
  Lock,
  CheckCircle2,
  PenTool,
  ArrowRight,
  ShieldCheck,
  FileText,
  Mail,
  Eye,
  Download,
  Upload,
  UserPlus,
  Settings,
  Send,
  ChevronDown,
  Building2,
  CreditCard,
  AlertCircle,
  FileSignature,
  Fingerprint,
  Scale,
  Server,
  Globe,
  Award,
  GitBranch,
} from "lucide-react";
import { useEffect, useState } from "react";
import { StructuredData } from "@/components/seo/structured-data";
import Link from "next/link";
import { useCTAButtonClick } from "../../../hooks/use-cta-button-click";
import { useGoogleAnalytics } from "../../../hooks/use-google-analytics";

// Article Structured Data
const articleSchema = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Assinatura Digital ICP Brasil - Guia Completo",
  description:
    "Entenda como funciona a assinatura digital ICP Brasil e como usar o Doc Era para realizar assinaturas digitais com validade jurídica plena.",
  image: "https://www.docera.com.br/og-image.png",
  datePublished: "2024-11-07T00:00:00Z",
  dateModified: "2024-11-07T00:00:00Z",
  author: {
    "@type": "Organization",
    name: "Doc Era",
    url: "https://www.docera.com.br",
  },
  publisher: {
    "@type": "Organization",
    name: "Doc Era",
    logo: {
      "@type": "ImageObject",
      url: "https://www.docera.com.br/logo/base/full/base_logo_transparent_background.png",
    },
  },
  mainEntityOfPage: {
    "@type": "WebPage",
    "@id": "https://www.docera.com.br/blog/assinatura-digital",
  },
  articleSection: "Tecnologia",
  keywords:
    "assinatura digital, ICP Brasil, certificado digital, e-CPF, e-CNPJ, validade jurídica, PAdES, assinatura eletrônica",
};

// Breadcrumb Schema for this page
const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://www.docera.com.br",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Blog",
      item: "https://www.docera.com.br/blog",
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "Assinatura Digital ICP Brasil",
      item: "https://www.docera.com.br/blog/assinatura-digital",
    },
  ],
};

// FAQ Schema
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "A assinatura digital tem validade jurídica?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Sim! Assinaturas digitais realizadas com certificados ICP-Brasil têm validade jurídica plena no Brasil, equiparada à assinatura manuscrita, conforme a Medida Provisória 2.200-2/2001 e a Lei 14.063/2020.",
      },
    },
    {
      "@type": "Question",
      name: "Qual a diferença entre assinatura digital e eletrônica?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Assinatura eletrônica é um termo amplo que abrange qualquer forma de assinatura em meio digital. Já a assinatura digital é uma modalidade específica que utiliza criptografia e certificados digitais para garantir autenticidade, integridade e não-repúdio.",
      },
    },
    {
      "@type": "Question",
      name: "Preciso de certificado ICP-Brasil?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Depende do tipo de documento. Para documentos que exigem validade jurídica plena, recomenda-se certificado ICP-Brasil. Para processos internos, o Doc Era oferece autenticação por email/senha com rastreabilidade completa.",
      },
    },
  ],
};

export default function AssinaturaDigitalBlog() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const { trackCTAClick, trackTrialStart, trackPageView } =
    useGoogleAnalytics();

  useEffect(() => {
    trackPageView("Assinatura Digital ICP Brasil - Doc Era");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { handleCTAButtonClick } = useCTAButtonClick(() => {
    trackCTAClick("Começar Trial Grátis", "assinatura-digital-blog");
    trackTrialStart();
  });

  const handleStartTrial = () => {
    handleCTAButtonClick();
  };

  const faqItems = [
    {
      question: "A assinatura digital tem validade jurídica?",
      answer:
        "Sim! Assinaturas digitais realizadas com certificados ICP-Brasil têm validade jurídica plena no Brasil, equiparada à assinatura manuscrita, conforme a Medida Provisória 2.200-2/2001 e a Lei 14.063/2020. Documentos assinados digitalmente com certificados ICP-Brasil são aceitos em processos judiciais, contratos comerciais e transações governamentais.",
    },
    {
      question: "Qual a diferença entre assinatura digital e eletrônica?",
      answer:
        "Assinatura eletrônica é um termo amplo que abrange qualquer forma de assinatura em meio digital (pode ser uma imagem, clique em 'aceito', etc.). Já a assinatura digital é uma modalidade específica de assinatura eletrônica que utiliza criptografia e certificados digitais para garantir autenticidade, integridade e não-repúdio. A assinatura digital ICP-Brasil é a forma mais segura e com maior validade jurídica no Brasil.",
    },
    {
      question: "Preciso de certificado ICP-Brasil?",
      answer:
        "Depende do tipo de documento. Para documentos que exigem validade jurídica plena (contratos de alto valor, processos judiciais, transações com órgãos públicos), recomenda-se certificado ICP-Brasil. Para processos internos da empresa e documentos de menor criticidade, o Doc Era oferece autenticação por email/senha que já proporciona rastreabilidade e evidências de autoria.",
    },
    {
      question: "Como verificar uma assinatura digital?",
      answer:
        "No Doc Era, oferecemos uma página de verificação pública onde você pode validar qualquer documento assinado pela plataforma. Basta acessar a página de validação, fazer upload do PDF e o sistema verificará automaticamente a integridade das assinaturas, mostrando quem assinou, quando e se o documento foi alterado após a assinatura.",
    },
    {
      question: "Quanto custa o módulo de assinaturas digitais?",
      answer:
        "O módulo de assinaturas digitais é um adicional ao plano base do Doc Era, com precificação sob consulta de acordo com o volume de assinaturas da sua organização. Durante o período de trial de 30 dias, você pode testar o módulo gratuitamente sem limitações. Entre em contato com nossa equipe para um orçamento personalizado.",
    },
  ];

  return (
    <>
      {/* Structured Data for SEO */}
      <StructuredData data={articleSchema} />
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={faqSchema} />

      <div className="min-h-screen bg-background">
        {/* Animated Background Gradient */}
        <div className="fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-primary/10" />
          <motion.div
            className="absolute top-0 -left-1/4 w-1/2 h-1/2 bg-primary/20 rounded-full blur-3xl"
            animate={{
              x: [0, 100, 0],
              y: [0, 50, 0],
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "linear",
            }}
          />
          <motion.div
            className="absolute bottom-0 -right-1/4 w-1/2 h-1/2 bg-primary/10 rounded-full blur-3xl"
            animate={{
              x: [0, -100, 0],
              y: [0, -50, 0],
            }}
            transition={{
              duration: 25,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        </div>

        {/* Hero Section */}
        <article className="relative">
          <section className="relative min-h-[60vh] flex items-center justify-center px-4 py-20">
            <div className="container mx-auto max-w-5xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="space-y-8"
              >
                {/* Breadcrumb */}
                <nav className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Link
                    href="/"
                    className="hover:text-foreground transition-colors"
                  >
                    Início
                  </Link>
                  <ChevronDown className="h-4 w-4 rotate-[-90deg]" />
                  <span className="text-foreground">
                    Assinatura Digital ICP Brasil
                  </span>
                </nav>

                {/* Title */}
                <header className="space-y-6">
                  <div className="flex flex-wrap gap-3">
                    <Badge variant="secondary" className="text-sm px-4 py-1.5">
                      <FileSignature className="h-3 w-3 mr-1" />
                      Guia Completo
                    </Badge>
                    <Badge variant="outline" className="text-sm px-4 py-1.5">
                      <Scale className="h-3 w-3 mr-1" />
                      Validade Jurídica
                    </Badge>
                  </div>

                  <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight">
                    Assinatura Digital
                    <br />
                    <span className="text-primary">ICP Brasil</span>
                  </h1>

                  <p className="text-lg md:text-xl text-muted-foreground max-w-3xl leading-relaxed">
                    Entenda como funciona a assinatura digital com validade
                    jurídica plena e como usar o Doc Era para assinar documentos
                    de forma segura, rastreável e em conformidade com a
                    legislação brasileira.
                  </p>
                </header>

                {/* CTA Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 pt-4">
                  <Button
                    size="lg"
                    className="text-lg px-8 h-12 group"
                    onClick={handleStartTrial}
                  >
                    Começar Agora
                    <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="text-lg px-8 h-12"
                    onClick={() => router.push("/validate")}
                  >
                    <ShieldCheck className="mr-2 h-5 w-5" />
                    Verificar Assinatura
                  </Button>
                </div>
              </motion.div>
            </div>
          </section>

          {/* What is ICP Brasil */}
          <section className="py-20 md:py-32 px-4">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  O que é ICP-Brasil?
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  A Infraestrutura de Chaves Públicas Brasileira
                </p>
              </motion.div>

              <div className="grid md:grid-cols-2 gap-8 items-start">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6 }}
                  className="space-y-6"
                >
                  <Card className="border-2">
                    <CardContent className="pt-6 space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Shield className="h-8 w-8 text-primary" />
                      </div>
                      <h3 className="text-2xl font-bold">
                        Infraestrutura de Confiança
                      </h3>
                      <p className="text-muted-foreground leading-relaxed">
                        A ICP-Brasil é a infraestrutura oficial de certificação
                        digital do Brasil, criada pela Medida Provisória
                        2.200-2/2001. Ela estabelece uma cadeia de confiança que
                        garante a autenticidade e validade jurídica de
                        documentos digitais.
                      </p>
                      <div className="pt-4 space-y-3">
                        {[
                          "Reconhecida pelo governo federal",
                          "Cadeia de autoridades certificadoras",
                          "Padrões internacionais de segurança",
                          "Validade jurídica equiparada ao papel",
                        ].map((item, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                            <span className="text-sm text-muted-foreground">
                              {item}
                            </span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6 }}
                  className="space-y-6"
                >
                  <Card className="border-2">
                    <CardContent className="pt-6 space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Scale className="h-8 w-8 text-primary" />
                      </div>
                      <h3 className="text-2xl font-bold">Base Legal</h3>
                      <p className="text-muted-foreground leading-relaxed">
                        A validade jurídica das assinaturas digitais no Brasil é
                        garantida por marcos legais específicos que equiparam o
                        documento digital ao documento físico.
                      </p>
                      <div className="pt-4 space-y-4">
                        <div className="p-4 rounded-xl bg-muted/50">
                          <p className="font-semibold mb-1">MP 2.200-2/2001</p>
                          <p className="text-sm text-muted-foreground">
                            Institui a ICP-Brasil e garante autenticidade,
                            integridade e validade jurídica de documentos
                            eletrônicos
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-muted/50">
                          <p className="font-semibold mb-1">Lei 14.063/2020</p>
                          <p className="text-sm text-muted-foreground">
                            Dispõe sobre o uso de assinaturas eletrônicas em
                            interações com entes públicos
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Trust Chain Diagram */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="mt-12"
              >
                <Card className="border-2 bg-gradient-to-br from-primary/5 to-primary/10">
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-bold mb-6 text-center">
                      Cadeia de Confiança ICP-Brasil
                    </h3>
                    <div className="grid md:grid-cols-4 gap-4">
                      {[
                        {
                          icon: Award,
                          title: "AC-Raiz",
                          desc: "Autoridade máxima (ITI)",
                        },
                        {
                          icon: Building2,
                          title: "AC Intermediária",
                          desc: "Serpro, Certisign, etc",
                        },
                        {
                          icon: Server,
                          title: "AC Final",
                          desc: "Emite certificados",
                        },
                        {
                          icon: Users,
                          title: "Usuário Final",
                          desc: "e-CPF ou e-CNPJ",
                        },
                      ].map((item, idx) => (
                        <div key={idx} className="text-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                            <item.icon className="h-8 w-8 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold">{item.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>

          {/* How Digital Signatures Work */}
          <section className="py-20 md:py-32 px-4 bg-muted/30">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Como Funciona a Assinatura Digital
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  Entenda a tecnologia por trás da segurança
                </p>
              </motion.div>

              {/* Technical Flow */}
              <div className="grid md:grid-cols-3 gap-8 mb-12">
                {[
                  {
                    icon: Fingerprint,
                    title: "1. Geração do Hash",
                    desc: "O documento é processado por um algoritmo (SHA-256) que gera uma 'impressão digital' única. Qualquer alteração no documento muda completamente o hash.",
                    color: "from-blue-500/10 to-blue-500/5",
                  },
                  {
                    icon: Lock,
                    title: "2. Criptografia",
                    desc: "O hash é criptografado com a chave privada do certificado digital. Apenas o par de chaves específico pode descriptografar esta informação.",
                    color: "from-purple-500/10 to-purple-500/5",
                  },
                  {
                    icon: ShieldCheck,
                    title: "3. Verificação",
                    desc: "Qualquer pessoa pode verificar a assinatura usando a chave pública. O sistema valida o hash e confirma que o documento não foi alterado.",
                    color: "from-green-500/10 to-green-500/5",
                  },
                ].map((step, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1 }}
                  >
                    <Card className="border-2 h-full">
                      <CardContent className="pt-6 space-y-4">
                        <div
                          className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center`}
                        >
                          <step.icon className="h-8 w-8 text-primary" />
                        </div>
                        <h3 className="text-xl font-bold">{step.title}</h3>
                        <p className="text-muted-foreground leading-relaxed">
                          {step.desc}
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {/* Key Principles */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="grid md:grid-cols-3 gap-6"
              >
                {[
                  {
                    icon: Shield,
                    title: "Integridade",
                    desc: "Garante que o documento não foi alterado após a assinatura",
                  },
                  {
                    icon: Fingerprint,
                    title: "Autenticidade",
                    desc: "Comprova a identidade de quem assinou o documento",
                  },
                  {
                    icon: Lock,
                    title: "Não-repúdio",
                    desc: "Impede que o signatário negue ter assinado o documento",
                  },
                ].map((principle, idx) => (
                  <Card
                    key={idx}
                    className="border bg-background/50 backdrop-blur-sm"
                  >
                    <CardContent className="pt-6 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                        <principle.icon className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="font-bold">{principle.title}</h4>
                      <p className="text-sm text-muted-foreground">
                        {principle.desc}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </motion.div>

              {/* PAdES Standard */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mt-12"
              >
                <Card className="border-2 bg-primary/5">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Globe className="h-6 w-6 text-primary" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-xl font-bold">
                          Padrão PAdES (PDF Advanced Electronic Signatures)
                        </h4>
                        <p className="text-muted-foreground">
                          O Doc Era utiliza o padrão internacional PAdES para
                          incorporar assinaturas digitais em documentos PDF.
                          Este padrão, definido pela ETSI (European
                          Telecommunications Standards Institute), garante
                          compatibilidade e interoperabilidade com sistemas ao
                          redor do mundo, permitindo que assinaturas sejam
                          verificadas em diferentes softwares e plataformas.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>

          {/* Types of Certificates */}
          <section className="py-20 md:py-32 px-4">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Tipos de Certificados Digitais
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  Escolha o certificado ideal para sua necessidade
                </p>
              </motion.div>

              {/* e-CPF vs e-CNPJ */}
              <div className="grid md:grid-cols-2 gap-8 mb-12">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                >
                  <Card className="border-2 h-full">
                    <CardContent className="pt-6 space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center">
                          <Users className="h-8 w-8 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="text-2xl font-bold">e-CPF</h3>
                          <p className="text-sm text-muted-foreground">
                            Pessoa Física
                          </p>
                        </div>
                      </div>
                      <p className="text-muted-foreground">
                        Certificado digital vinculado ao CPF de uma pessoa
                        física. Ideal para profissionais autônomos,
                        profissionais liberais e uso pessoal.
                      </p>
                      <div className="space-y-3">
                        <p className="font-semibold text-sm">Casos de uso:</p>
                        {[
                          "Imposto de Renda",
                          "Processos judiciais eletrônicos",
                          "Assinatura de contratos pessoais",
                          "Acesso a sistemas governamentais",
                        ].map((item, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <CheckCircle2 className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <span className="text-sm text-muted-foreground">
                              {item}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-4 border-t">
                        <div className="flex items-center gap-2 text-sm">
                          <CreditCard className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            Custo: R$ 150-300/ano
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                >
                  <Card className="border-2 h-full border-primary bg-primary/5">
                    <CardContent className="pt-6 space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                          <Building2 className="h-8 w-8 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-2xl font-bold">e-CNPJ</h3>
                            <Badge variant="secondary" className="text-xs">
                              Recomendado
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Pessoa Jurídica
                          </p>
                        </div>
                      </div>
                      <p className="text-muted-foreground">
                        Certificado digital vinculado ao CNPJ da empresa. Ideal
                        para empresas que precisam assinar documentos
                        institucionais e realizar transações corporativas.
                      </p>
                      <div className="space-y-3">
                        <p className="font-semibold text-sm">Casos de uso:</p>
                        {[
                          "Contratos empresariais",
                          "Nota fiscal eletrônica (NF-e)",
                          "Declarações fiscais (SPED)",
                          "Procurações e documentos corporativos",
                        ].map((item, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                            <span className="text-sm text-muted-foreground">
                              {item}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-4 border-t">
                        <div className="flex items-center gap-2 text-sm">
                          <CreditCard className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            Custo: R$ 200-500/ano
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* A1 vs A3 */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <h3 className="text-2xl font-bold mb-6 text-center">
                      Tipo A1 vs Tipo A3
                    </h3>
                    <div className="grid md:grid-cols-2 gap-8">
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                            <FileText className="h-6 w-6 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-bold">Certificado A1</h4>
                            <p className="text-sm text-muted-foreground">
                              Arquivo digital (P12/PFX)
                            </p>
                          </div>
                        </div>
                        <ul className="space-y-3">
                          {[
                            "Armazenado em arquivo no computador",
                            "Pode ser instalado em múltiplos dispositivos",
                            "Ideal para servidores e automação",
                            "Validade de 1 ano",
                            "Menor custo",
                          ].map((item, idx) => (
                            <li key={idx} className="flex items-start gap-3">
                              <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                              <span className="text-sm text-muted-foreground">
                                {item}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="pt-2">
                          <Badge variant="secondary">
                            Recomendado para Doc Era
                          </Badge>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                            <CreditCard className="h-6 w-6 text-muted-foreground" />
                          </div>
                          <div>
                            <h4 className="font-bold">Certificado A3</h4>
                            <p className="text-sm text-muted-foreground">
                              Cartão ou Token físico
                            </p>
                          </div>
                        </div>
                        <ul className="space-y-3">
                          {[
                            "Armazenado em hardware (cartão/token)",
                            "Não pode ser copiado ou extraído",
                            "Requer dispositivo físico para usar",
                            "Validade de 1 a 5 anos",
                            "Maior segurança física",
                          ].map((item, idx) => (
                            <li key={idx} className="flex items-start gap-3">
                              <CheckCircle2 className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                              <span className="text-sm text-muted-foreground">
                                {item}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="pt-2">
                          <Badge variant="outline">
                            Difícil de automatizar
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>

          {/* Doc Era System */}
          <section className="py-20 md:py-32 px-4 bg-gradient-to-br from-primary/5 to-primary/10">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <Badge variant="secondary" className="text-sm px-4 py-2">
                  <PenTool className="h-4 w-4 mr-2" />
                  Doc Era
                </Badge>
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Sistema de Assinaturas do Doc Era
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  Solução completa para assinaturas digitais com ou sem
                  certificado ICP-Brasil
                </p>
              </motion.div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {[
                  {
                    icon: Users,
                    title: "Múltiplos Signatários",
                    desc: "Adicione quantos signatários precisar, sejam membros internos da organização ou pessoas externas.",
                  },
                  {
                    icon: Settings,
                    title: "Fluxos Configuráveis",
                    desc: "Escolha entre fluxo sequencial (assinam em ordem) ou paralelo (todos assinam simultaneamente).",
                  },
                  {
                    icon: Mail,
                    title: "Convites Automáticos",
                    desc: "Sistema envia automaticamente convites por email para todos os signatários com link de acesso.",
                  },
                  {
                    icon: Lock,
                    title: "Autenticação Segura",
                    desc: "Membros internos: email/senha. Externos: link único com código. Futuro: certificado ICP-Brasil.",
                  },
                  {
                    icon: Eye,
                    title: "Auditoria Completa",
                    desc: "Rastreamento completo: quem assinou, quando, de qual IP, qual dispositivo. Tudo registrado.",
                  },
                  {
                    icon: FileCheck,
                    title: "PDF com Assinaturas",
                    desc: "Documento final gerado automaticamente com todas as assinaturas incorporadas e verificáveis.",
                  },
                ].map((feature, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card className="border-2 bg-background/80 backdrop-blur-sm h-full">
                      <CardContent className="pt-6 space-y-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                          <feature.icon className="h-6 w-6 text-primary" />
                        </div>
                        <h3 className="font-bold text-lg">{feature.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {feature.desc}
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {/* Highlight Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <Card className="border-2 border-primary bg-background">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <AlertCircle className="h-6 w-6 text-primary" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-xl font-bold">
                          Flexibilidade e Validade Jurídica
                        </h4>
                        <p className="text-muted-foreground">
                          O Doc Era oferece dois níveis de assinatura: (1)
                          Autenticação por email/senha com auditoria completa,
                          ideal para processos internos e documentos de menor
                          criticidade; (2) Certificados ICP-Brasil (em
                          desenvolvimento) para documentos que exigem validade
                          jurídica plena. Ambos os métodos garantem
                          rastreabilidade e evidências de autoria, adequando-se
                          às necessidades de diferentes tipos de documentos
                          conforme a Lei 14.063/2020.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>

          {/* Step by Step */}
          <section className="py-20 md:py-32 px-4">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Como Assinar no Doc Era
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  Processo simples em 7 passos
                </p>
              </motion.div>

              <div className="space-y-8">
                {[
                  {
                    step: "1",
                    icon: Upload,
                    title: "Faça upload do documento",
                    desc: "Envie o documento PDF que precisa ser assinado para o sistema Doc Era.",
                  },
                  {
                    step: "2",
                    icon: Settings,
                    title: "Configure a solicitação de assinatura",
                    desc: "Defina título, mensagem opcional e data de expiração para o pedido.",
                  },
                  {
                    step: "3",
                    icon: UserPlus,
                    title: "Adicione os signatários",
                    desc: "Escolha membros internos da organização ou adicione pessoas externas por email.",
                  },
                  {
                    step: "4",
                    icon: GitBranch,
                    title: "Escolha o fluxo de assinatura",
                    desc: "Sequencial: signatários assinam em ordem definida. Paralelo: todos podem assinar simultaneamente.",
                  },
                  {
                    step: "5",
                    icon: Send,
                    title: "Envie os convites",
                    desc: "Sistema envia automaticamente convites por email com links seguros de acesso.",
                  },
                  {
                    step: "6",
                    icon: PenTool,
                    title: "Signatários autenticam e assinam",
                    desc: "Cada pessoa recebe o convite, visualiza o documento, autentica-se e assina digitalmente.",
                  },
                  {
                    step: "7",
                    icon: Download,
                    title: "Baixe o documento assinado",
                    desc: "Após todas as assinaturas, o PDF final é gerado automaticamente com todas as assinaturas incorporadas.",
                  },
                ].map((step, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card className="border-2">
                      <CardContent className="pt-6">
                        <div className="flex flex-col md:flex-row gap-6 items-start">
                          <div className="flex items-center gap-4 flex-shrink-0">
                            <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
                              {step.step}
                            </div>
                            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                              <step.icon className="h-6 w-6 text-primary" />
                            </div>
                          </div>
                          <div className="space-y-2 flex-1">
                            <h3 className="text-xl font-bold">{step.title}</h3>
                            <p className="text-muted-foreground">{step.desc}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* Security & Compliance */}
          <section className="py-20 md:py-32 px-4 bg-muted/30">
            <div className="container mx-auto max-w-7xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Segurança e Conformidade
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                  Proteção máxima em todas as camadas
                </p>
              </motion.div>

              <div className="grid md:grid-cols-2 gap-8">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                >
                  <Card className="border-2 h-full">
                    <CardContent className="pt-6 space-y-6">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Shield className="h-8 w-8 text-primary" />
                      </div>
                      <h3 className="text-2xl font-bold">
                        Verificação de Integridade
                      </h3>
                      <div className="space-y-4">
                        {[
                          {
                            title: "Hash SHA-256",
                            desc: "Cada documento assinado recebe uma impressão digital criptográfica única",
                          },
                          {
                            title: "Detecção de Alterações",
                            desc: "Qualquer modificação no documento invalida a assinatura",
                          },
                          {
                            title: "Verificação Pública",
                            desc: "Qualquer pessoa pode validar a autenticidade do documento",
                          },
                        ].map((item, idx) => (
                          <div key={idx} className="space-y-1">
                            <p className="font-semibold">{item.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                >
                  <Card className="border-2 h-full">
                    <CardContent className="pt-6 space-y-6">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Eye className="h-8 w-8 text-primary" />
                      </div>
                      <h3 className="text-2xl font-bold">
                        Trilha de Auditoria Completa
                      </h3>
                      <div className="space-y-4">
                        {[
                          {
                            title: "Rastreamento de IP",
                            desc: "Endereço IP registrado para cada assinatura realizada",
                          },
                          {
                            title: "Identificação de Dispositivo",
                            desc: "User agent e informações do navegador/dispositivo usado",
                          },
                          {
                            title: "Timestamp Preciso",
                            desc: "Data e hora exatas de cada ação no processo de assinatura",
                          },
                        ].map((item, idx) => (
                          <div key={idx} className="space-y-1">
                            <p className="font-semibold">{item.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Compliance Badges */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mt-12"
              >
                <Card className="border-2 bg-primary/5">
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-bold mb-6 text-center">
                      Conformidade e Legislação
                    </h3>
                    <div className="grid md:grid-cols-3 gap-6">
                      {[
                        {
                          icon: Scale,
                          title: "LGPD Compliant",
                          desc: "Tratamento de dados pessoais conforme Lei Geral de Proteção de Dados",
                        },
                        {
                          icon: FileCheck,
                          title: "Lei 14.063/2020",
                          desc: "Assinaturas eletrônicas em conformidade com legislação brasileira",
                        },
                        {
                          icon: Shield,
                          title: "Criptografia",
                          desc: "Dados criptografados em trânsito (TLS) e em repouso",
                        },
                      ].map((item, idx) => (
                        <div key={idx} className="text-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                            <item.icon className="h-8 w-8 text-primary" />
                          </div>
                          <div>
                            <p className="font-bold">{item.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </section>

          {/* FAQ Section */}
          <section className="py-20 md:py-32 px-4">
            <div className="container mx-auto max-w-4xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center space-y-6 mb-16"
              >
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  Perguntas Frequentes
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground">
                  Tire suas dúvidas sobre assinaturas digitais
                </p>
              </motion.div>

              <div className="space-y-4">
                {faqItems.map((item, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card
                      className="border-2 cursor-pointer hover:border-primary/50 transition-colors"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    >
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between gap-4">
                          <h3 className="font-bold text-lg flex-1">
                            {item.question}
                          </h3>
                          <ChevronDown
                            className={`h-5 w-5 text-muted-foreground flex-shrink-0 transition-transform ${
                              openFaq === idx ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                        {openFaq === idx && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-4 text-muted-foreground leading-relaxed"
                          >
                            {item.answer}
                          </motion.div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* Final CTA */}
          <section className="py-20 md:py-32 px-4 bg-gradient-to-br from-primary/10 via-background to-primary/5 relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-white/5" />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="container mx-auto max-w-4xl text-center space-y-12 relative z-10"
            >
              <div className="space-y-6">
                <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight">
                  Comece a assinar documentos
                  <br />
                  <span className="text-primary">hoje mesmo</span>
                </h2>
                <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
                  Experimente o módulo de assinaturas digitais gratuitamente por
                  30 dias. Sem cartão de crédito, sem compromisso.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  size="lg"
                  className="text-lg px-10 h-14 group"
                  onClick={handleStartTrial}
                >
                  Começar Trial Grátis
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="text-lg px-10 h-14"
                  onClick={() => router.push("/validate")}
                >
                  <ShieldCheck className="mr-2 h-5 w-5" />
                  Verificar Assinatura
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Trial de 30 dias • Suporte em português • LGPD compliant
              </p>
            </motion.div>
          </section>
        </article>
      </div>
    </>
  );
}
