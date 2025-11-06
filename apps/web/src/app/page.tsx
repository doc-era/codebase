"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowRight,
  Sparkles,
  FileText,
  Search,
  Calendar,
  Shield,
  ShieldCheck,
  Building2,
  Users,
  HardDrive,
  Bell,
  CreditCard,
  Clock,
  UserCog,
  CheckCircle2,
  Play,
  Quote,
  GitBranch,
  PenTool,
} from "lucide-react";
import { useState, useMemo } from "react";
import React from "react";
import { usePublicProductsQuery } from "@/hooks/api/public/use-public-products.query";
import {
  StructuredData,
  organizationSchema,
  websiteSchema,
  softwareApplicationSchema,
  breadcrumbSchema,
} from "@/components/seo/structured-data";
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";
import { ContactForm } from "@/components/landing/contact-form";

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(0);
  const { data: products, isLoading: productsLoading } =
    usePublicProductsQuery();
  const {
    trackCTAClick,
    trackDemoClick,
    trackTrialStart,
    trackFeatureTabClick,
    trackPricingView,
    trackFooterLinkClick,
  } = useGoogleAnalytics();

  // Extract base product and storage tiers from API data
  const pricingData = useMemo(() => {
    const baseProduct = products?.find(
      (p) => p.slug === "gestao-de-documentos"
    );

    // Format storage tiers from API
    let storageTiers: {
      range: string;
      upTo: string | number;
      price: string;
      highlight: boolean;
    }[] = [];

    if (baseProduct?.storageMeteredPrice?.tiers) {
      storageTiers = baseProduct.storageMeteredPrice.tiers.map((tier, idx) => {
        const upTo = tier.up_to === null ? "∞" : tier.up_to;
        const prevTier =
          idx > 0
            ? baseProduct.storageMeteredPrice!.tiers[idx - 1].up_to + 1
            : 0;

        return {
          range: `${prevTier}-${upTo} GB`,
          upTo,
          price:
            tier.value === 0
              ? "Incluso"
              : `R$ ${(tier.value / 100).toFixed(2)}/GB`,
          highlight: idx === 0,
        };
      });
    }

    return {
      baseProduct,
      storageTiers,
      basePrice: baseProduct?.price
        ? `R$ ${baseProduct.price.toFixed(2)}`
        : null,
      firstTierPrice: storageTiers[0],
    };
  }, [products]);

  const handleAccessApp = () => {
    // Track CTA click
    trackCTAClick("Começar Trial Grátis", "hero_section");
    trackTrialStart();

    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const user = localStorage.getItem("user");

    if (token && user) {
      // Check if user has organizations
      const organizationsStr = localStorage.getItem("organizations");

      if (organizationsStr) {
        try {
          const organizations = JSON.parse(organizationsStr);

          if (organizations && organizations.length > 0) {
            // Check if there's a current organization saved
            const currentOrgStr = localStorage.getItem("currentOrganization");

            if (currentOrgStr) {
              try {
                const currentOrg = JSON.parse(currentOrgStr);
                // Redirect to the current organization
                router.push(`/dashboard/${currentOrg.id}`);
                return;
              } catch {
                // If parsing fails, continue to use first organization
              }
            }

            // Redirect to the first organization
            router.push(`/dashboard/${organizations[0].id}`);
          } else {
            // No organizations found, redirect to a setup page or login
            // For now, redirect to login to fetch organizations
            router.push("/auth/login");
          }
        } catch {
          // If parsing fails, redirect to login
          router.push("/auth/login");
        }
      } else {
        // No organizations in storage, redirect to login to fetch them
        router.push("/auth/login");
      }
    } else {
      router.push("/auth/login");
    }
  };

  const features = [
    {
      icon: Search,
      title: "Busca Inteligente (Opcional)",
      description:
        "Adicione o módulo de Document Intelligence para digitalizar documentos e encontrar qualquer informação em segundos. OCR automático extrai texto de PDFs escaneados, imagens e documentos.",
      badge: "Adicional",
      details: [
        "OCR automático em todos os formatos (produto adicional)",
        "Busca por conteúdo extraído com snippets destacados",
        "Suporte a PDFs, imagens, Word e mais",
        "Full-text search em português",
        "Cobrança por página processada",
      ],
    },
    {
      icon: Calendar,
      title: "Extração de Datas (Opcional)",
      description:
        "Incluído no módulo Document Intelligence: IA identifica automaticamente datas importantes em documentos escaneados e sugere lembretes contextualizados para você nunca perder um prazo.",
      badge: "Novo",
      details: [
        "Detecção automática de datas futuras",
        "Sugestão de rótulos contextuais (Vencimento, Prazo, etc.)",
        "Score de confiança para cada sugestão",
        "Aceite ou rejeite com 1 clique",
        "Incluído no módulo de Document Intelligence",
      ],
    },
    {
      icon: FileText,
      title: "Gestão de Documentos",
      description:
        "Versionamento automático, organização em pastas hierárquicas e histórico completo de alterações para auditoria e compliance empresarial.",
      details: [
        "Versionamento automático de alterações",
        "Organização em pastas e subpastas",
        "Histórico completo de quem fez o quê",
        "Restauração de versões anteriores",
      ],
    },
    {
      icon: GitBranch,
      title: "Workflows e Aprovações",
      description:
        "Sistema completo de aprovações com workflows configuráveis. Defina políticas, múltiplos níveis de aprovação e acompanhe o status em tempo real.",
      badge: "Novo",
      details: [
        "Políticas de aprovação customizáveis",
        "Múltiplos níveis (Revisor, Aprovador, Responsável)",
        "Triggers automáticos por pasta ou tipo",
        "Histórico completo de aprovações",
        "Notificações automáticas",
      ],
    },
    {
      icon: PenTool,
      title: "Assinaturas Digitais",
      description:
        "Assine documentos digitalmente com validade jurídica plena. Certificados ICP-Brasil, múltiplos signatários, rastreabilidade completa e conformidade com Lei 14.063/2020.",
      badge: "Novo",
      details: [
        "Certificados digitais ICP-Brasil (e-CPF, e-CNPJ)",
        "Múltiplos signatários com ordem definida",
        "Posicionamento visual customizado",
        "Autenticação por email/senha ou certificado",
        "Rastreabilidade completa (IP, localização, timestamp)",
      ],
    },
    {
      icon: Shield,
      title: "Sistema de Permissões",
      description:
        "Controle granular de acesso. Defina exatamente quem pode visualizar, editar ou excluir cada documento por usuário ou departamento.",
      details: [
        "Permission sets personalizáveis",
        "Controle por módulo e ação específica",
        "Múltiplos níveis de acesso",
        "Auditoria de todas as permissões",
      ],
    },
    {
      icon: Building2,
      title: "Múltiplas Organizações",
      description:
        "Isolamento completo entre empresas. Cada organização opera de forma independente com dados completamente separados e seguros.",
      details: [
        "Dados isolados por organização",
        "Usuários podem fazer parte de várias empresas",
        "Configurações independentes",
        "Billing separado por organização",
      ],
    },
    {
      icon: Users,
      title: "Gestão de Departamentos",
      description:
        "Estruture sua organização por áreas e controle o acesso a documentos e funcionalidades por departamento com hierarquia clara.",
      details: [
        "Organize por áreas da empresa",
        "Controle de acesso por departamento",
        "Hierarquia organizacional visual",
        "Compartilhamento entre áreas",
      ],
    },
    {
      icon: HardDrive,
      title: "Armazenamento Escalável",
      description: `Comece com ${pricingData.firstTierPrice?.upTo} GB incluídos e pague apenas pelo que exceder. Modelo pay-as-you-grow transparente e econômico.`,
      details: [
        `${pricingData.firstTierPrice?.upTo} GB incluídos no plano base`,
        "Pricing em tiers (quanto mais usa, mais barato)",
        "Armazenamento seguro na nuvem",
        "Backup automático de todos os arquivos",
      ],
    },
    {
      icon: Bell,
      title: "Sistema de Notificações",
      description:
        "Lembretes automáticos de datas importantes, atualizações de documentos e notificações personalizáveis por email e no sistema.",
      details: [
        "Notificações de datas importantes",
        "Alertas de atualizações em documentos",
        "Email e notificações in-app",
        "Configurações personalizáveis",
      ],
    },
    {
      icon: CreditCard,
      title: "Pagamentos Inteligentes",
      description:
        "Integração com Stripe para cobranças recorrentes automáticas. Modelo de precificação flexível baseado em uso real.",
      details: [
        "Integração nativa com Stripe",
        "Cobranças recorrentes automáticas",
        "Múltiplos métodos de pagamento",
        "Histórico completo de transações",
      ],
    },
    {
      icon: Clock,
      title: "Tarefas Agendadas",
      description:
        "Automação de processos internos com monitoramento em tempo real, logs detalhados e retry automático em caso de falhas.",
      details: [
        "Agendamento de tarefas automáticas",
        "Monitoramento em tempo real",
        "Retry automático em falhas",
        "Logs detalhados de execução",
      ],
    },
    {
      icon: UserCog,
      title: "Gestão de Usuários",
      description:
        "Autenticação segura, verificação de email automática, recuperação de senha e perfis personalizáveis para cada usuário.",
      details: [
        "Autenticação segura com JWT",
        "Verificação automática de email",
        "Recuperação de senha self-service",
        "Perfis personalizáveis",
      ],
    },
  ];

  const testimonials = [
    {
      name: "Carlos Mendes",
      role: "Sócio, Mendes & Associados Advocacia",
      content:
        "O Doc Era transformou a forma como gerenciamos nossos processos. O controle de acesso e o versionamento de documentos trouxeram segurança e organização que não tínhamos antes.",
    },
    {
      name: "Ana Paula Silva",
      role: "Diretora de RH, TechConsulting",
      content:
        "Finalmente conseguimos centralizar todos os documentos dos colaboradores com a segurança e controle que a LGPD exige. O sistema de permissões é excepcional.",
    },
    {
      name: "Roberto Oliveira",
      role: "CEO, Innovate Solutions",
      content:
        "A flexibilidade do modelo de assinatura foi decisiva. Começamos pequenos e escalamos conforme a empresa cresceu, sem surpresas no faturamento.",
    },
  ];

  return (
    <>
      {/* Structured Data for SEO */}
      <StructuredData data={organizationSchema} />
      <StructuredData data={websiteSchema} />
      <StructuredData data={softwareApplicationSchema} />
      <StructuredData data={breadcrumbSchema} />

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
        <section className="relative min-h-screen flex items-center justify-center px-4 py-20">
          <div className="container mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="max-w-5xl mx-auto text-center space-y-12"
            >
              {/* Main Heading */}
              <header className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex justify-center mb-6"
                >
                  <Image
                    className="w-full max-w-6xl h-auto object-contain"
                    src="/logo/base/full/base_logo_transparent_background.png"
                    alt="Doc Era - Sistema de gestão documental para pequenas e médias empresas"
                    width={1200}
                    height={480}
                    priority
                  />
                </motion.div>
                <h1 className="sr-only">
                  Doc Era - Gestão Documental Inteligente para PMEs
                </h1>
              </header>

              {/* Description */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed"
              >
                Organize, compartilhe e gerencie documentos com segurança
                máxima. Controle de acesso granular, versionamento automático e
                recursos inteligentes opcionais para otimizar seu fluxo de
                trabalho.
              </motion.p>

              {/* CTA Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-8"
              >
                <Button
                  size="lg"
                  className="text-lg px-10 h-14 group"
                  onClick={handleAccessApp}
                >
                  Começar Trial Grátis
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="text-lg px-10 h-14"
                  onClick={() => {
                    trackDemoClick();
                    const element = document.getElementById("features");
                    element?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <Play className="mr-2 h-5 w-5" />
                  Ver Demonstração
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="text-lg px-10 h-14"
                  onClick={() => {
                    trackCTAClick(
                      "Verificar Assinatura Digital",
                      "hero_section"
                    );
                    router.push("/validate");
                  }}
                >
                  <ShieldCheck className="mr-2 h-5 w-5" />
                  Verificar Assinatura Digital
                </Button>
              </motion.div>

              {/* Trust Badge */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
                className="text-sm text-muted-foreground pt-8"
              >
                Sem cartão de crédito • Cancele quando quiser • LGPD Compliant
              </motion.p>
            </motion.div>
          </div>

          {/* Scroll Indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, y: [0, 10, 0] }}
            transition={{
              opacity: { delay: 1 },
              y: { duration: 2, repeat: Infinity },
            }}
            className="absolute bottom-10 left-1/2 transform -translate-x-1/2"
          >
            <div className="w-6 h-10 border-2 border-muted-foreground/30 rounded-full flex items-start justify-center p-2">
              <motion.div
                animate={{ y: [0, 12, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full"
              />
            </div>
          </motion.div>
        </section>

        {/* Features Section with Interactive Tabs */}
        <section id="features" className="py-32 px-4">
          <div className="container mx-auto max-w-7xl">
            <motion.header
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center space-y-6 mb-20"
            >
              <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
                Tudo que sua empresa precisa
              </h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                11 funcionalidades integradas para transformar sua gestão
                documental
              </p>
            </motion.header>

            {/* Tab Navigation */}
            <div className="flex flex-wrap gap-3 justify-center mb-16">
              {features.map((feature, index) => (
                <motion.button
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => {
                    setActiveTab(index);
                    trackFeatureTabClick(feature.title);
                  }}
                  className={`relative px-6 py-3 rounded-full transition-all ${
                    activeTab === index
                      ? "bg-primary text-primary-foreground shadow-lg"
                      : "bg-muted hover:bg-muted/80 text-muted-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <feature.icon className="h-4 w-4" />
                    <span className="font-medium">{feature.title}</span>
                    {feature.badge && (
                      <Badge variant="secondary" className="ml-1 text-xs">
                        {feature.badge}
                      </Badge>
                    )}
                  </span>
                </motion.button>
              ))}
            </div>

            {/* Tab Content */}
            <motion.article
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-muted/30 backdrop-blur-sm rounded-3xl p-12 md:p-16 border"
            >
              <div className="grid md:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
                <div className="space-y-6">
                  <div
                    className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10"
                    aria-hidden="true"
                  >
                    {React.createElement(features[activeTab].icon, {
                      className: "h-10 w-10 text-primary",
                    })}
                  </div>
                  <h3 className="text-4xl font-bold">
                    {features[activeTab].title}
                  </h3>
                  <p className="text-xl text-muted-foreground leading-relaxed">
                    {features[activeTab].description}
                  </p>
                  {features[activeTab].details && (
                    <ul className="space-y-3 pt-4">
                      {features[activeTab].details.map((detail, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <CheckCircle2
                            className="h-5 w-5 text-primary flex-shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span className="text-muted-foreground">
                            {detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="relative aspect-square" aria-hidden="true">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 rounded-2xl" />
                  <div className="relative h-full flex items-center justify-center">
                    {React.createElement(features[activeTab].icon, {
                      className: "h-48 w-48 text-primary/30",
                    })}
                  </div>
                </div>
              </div>
            </motion.article>
          </div>
        </section>

        {/* Date Extraction Highlight */}
        <section className="py-32 px-4 bg-gradient-to-b from-primary/5 to-background">
          <div className="container mx-auto max-w-7xl">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <motion.div
                initial={{ opacity: 0, x: -50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="space-y-8"
              >
                <div className="inline-flex gap-2">
                  <Badge variant="secondary" className="text-sm px-4 py-1.5">
                    <Sparkles className="h-3 w-3 mr-1" />
                    Lançamento Recente
                  </Badge>
                  <Badge variant="outline" className="text-sm px-4 py-1.5">
                    Módulo Adicional
                  </Badge>
                </div>
                <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
                  Nunca mais perca
                  <br />
                  um prazo importante
                </h2>
                <p className="text-xl text-muted-foreground leading-relaxed">
                  Com o módulo Document Intelligence, o sistema identifica
                  automaticamente datas em seus documentos escaneados e sugere
                  lembretes contextualizados. IA analisa o texto ao redor e
                  propõe rótulos inteligentes.
                </p>

                <div className="space-y-6 pt-4">
                  {[
                    {
                      step: "1",
                      title: "Detecção Automática",
                      desc: "IA identifica datas em vários formatos no texto extraído por OCR",
                    },
                    {
                      step: "2",
                      title: "Sugestão Inteligente",
                      desc: "Sistema analisa contexto e sugere rótulos (Vencimento, Prazo, Validade)",
                    },
                    {
                      step: "3",
                      title: "Aceite com 1 Clique",
                      desc: "Revise sugestões com score de confiança e aceite direto no painel",
                    },
                  ].map((item, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: idx * 0.1, duration: 0.5 }}
                      className="flex gap-4"
                    >
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-xl font-bold text-primary">
                          {item.step}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-lg">{item.title}</p>
                        <p className="text-muted-foreground">{item.desc}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6">
                  <p className="text-sm leading-relaxed">
                    <span className="font-semibold">Exemplo prático:</span> Ao
                    escanear uma conta de luz, o sistema encontra
                    &quot;15/12/2024&quot; no texto, identifica palavras como
                    &quot;vencimento&quot; ao redor, e sugere automaticamente
                    &quot;Vencimento - 15/12/2024&quot; com 92% de confiança.
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="relative"
              >
                <div className="relative aspect-square rounded-3xl overflow-hidden bg-gradient-to-br from-primary/20 to-primary/5 border-2 border-primary/10">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Calendar className="h-64 w-64 text-primary/30" />
                  </div>
                  <div className="absolute top-8 right-8">
                    <div className="bg-background/95 backdrop-blur-sm rounded-xl p-4 shadow-2xl border">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
                          <CheckCircle2 className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Data sugerida
                          </p>
                          <p className="font-semibold">15/12/2024</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-32 px-4">
          <div className="container mx-auto max-w-6xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="grid md:grid-cols-3 gap-12 text-center"
            >
              {[
                {
                  number: "100%",
                  label: "Seguro e Organizado",
                  desc: "Controle total sobre seus documentos",
                },
                {
                  number: "30 dias",
                  label: "Trial Grátis",
                  desc: "Sem cartão de crédito",
                },
                {
                  number: pricingData.firstTierPrice?.upTo,
                  label: "Storage Incluído",
                  desc: "Escale conforme usa",
                },
              ].map((stat, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.1 }}
                  className="space-y-2"
                >
                  <p className="text-6xl md:text-7xl font-bold">
                    {stat.number}
                  </p>
                  <p className="text-xl font-semibold">{stat.label}</p>
                  <p className="text-muted-foreground">{stat.desc}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Pricing Section - Minimalist */}
        <section id="pricing" className="py-32 px-4 bg-muted/30">
          <div className="container mx-auto max-w-5xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              onViewportEnter={() => trackPricingView()}
              className="text-center space-y-6 mb-20"
            >
              <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
                Precificação transparente
              </h2>
              <p className="text-xl text-muted-foreground">
                Pague apenas pelo que usar. Sem taxas ocultas ou contratos
                longos.
              </p>
              {productsLoading && (
                <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                  <span className="inline-block w-4 h-4 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
                  Carregando preços atualizados...
                </p>
              )}
            </motion.div>

            <div className="space-y-8">
              {/* Pricing Cards - Trial + Paid */}
              <div className="grid md:grid-cols-2 gap-8">
                {/* Trial Card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-3xl p-10 border-2 border-primary/20"
                >
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <Badge
                        variant="secondary"
                        className="text-xs px-3 py-1 w-fit"
                      >
                        Trial Gratuito
                      </Badge>
                      <h3 className="text-3xl font-bold">30 Dias Grátis</h3>
                      <p className="text-muted-foreground">
                        Experimente todas as funcionalidades
                      </p>
                    </div>
                    <div className="space-y-3 pt-4">
                      {[
                        "Acesso completo ao sistema",
                        "Sem cartão de crédito",
                        "Cancele quando quiser",
                        "Suporte prioritário",
                      ].map((feature, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />
                          <span className="text-sm">{feature}</span>
                        </div>
                      ))}
                    </div>
                    <Button
                      size="lg"
                      className="w-full mt-6"
                      onClick={() => {
                        trackCTAClick("Começar Trial", "pricing_trial_card");
                        handleAccessApp();
                      }}
                    >
                      Começar Trial
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>

                {/* Paid Plan Card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 }}
                  className="bg-primary text-primary-foreground rounded-3xl p-10 border-2 border-primary relative overflow-hidden"
                >
                  <div className="absolute top-4 right-4">
                    <Badge variant="secondary" className="text-xs px-3 py-1">
                      Popular
                    </Badge>
                  </div>
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <h3 className="text-3xl font-bold">Plano Mensal</h3>
                      <div className="flex items-baseline gap-2">
                        {pricingData.basePrice ? (
                          <>
                            <span className="text-5xl font-bold">
                              {pricingData.basePrice.split("/")[0]}
                            </span>
                            <span className="text-2xl">/mês</span>
                          </>
                        ) : (
                          <>
                            <span className="text-5xl font-bold">R$ --</span>
                            <span className="text-2xl">/mês</span>
                          </>
                        )}
                      </div>
                      <p className="text-primary-foreground/80 text-sm">
                        Preço base + uso adicional de armazenamento
                      </p>
                    </div>
                    <div className="space-y-3 pt-4">
                      {[
                        "Tudo do trial incluído",
                        `${pricingData.firstTierPrice?.upTo} GB de armazenamento`,
                        "Usuários ilimitados",
                        "Suporte prioritário",
                      ].map((feature, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                          <span className="text-sm">{feature}</span>
                        </div>
                      ))}
                    </div>
                    <Button
                      size="lg"
                      variant="secondary"
                      className="w-full mt-6"
                      onClick={() => {
                        trackCTAClick("Começar Agora", "pricing_paid_card");
                        handleAccessApp();
                      }}
                    >
                      Começar Agora
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>
              </div>

              {/* Features Grid */}
              <div className="grid md:grid-cols-2 gap-8">
                {/* Base Features */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  className="bg-background rounded-3xl p-10 border-2 space-y-6"
                >
                  <h3 className="text-2xl font-bold">Incluído no plano</h3>
                  <ul className="space-y-4">
                    {[
                      `${pricingData.firstTierPrice?.upTo} GB de armazenamento`,
                      "Usuários e departamentos ilimitados",
                      "Versionamento automático de documentos",
                      "Sistema de permissões granular",
                      "Notificações e lembretes",
                      "Gestão completa de documentos e pastas",
                    ].map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>

                {/* Storage Tiers */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  className="bg-background rounded-3xl p-10 border-2 space-y-6"
                >
                  <div className="space-y-2">
                    <h3 className="text-2xl font-bold">
                      Armazenamento adicional
                    </h3>
                    <p className="text-muted-foreground">
                      Pague apenas pelo que exceder{" "}
                      {pricingData.firstTierPrice?.upTo} GB
                    </p>
                  </div>
                  <div className="space-y-4 pt-4">
                    {pricingData.storageTiers.map((tier, idx) => (
                      <div
                        key={idx}
                        className={`flex justify-between items-center py-3 border-b last:border-0 ${
                          tier.highlight ? "text-primary font-semibold" : ""
                        }`}
                      >
                        <span>{tier.range}</span>
                        <span
                          className={
                            tier.highlight ? "" : "text-muted-foreground"
                          }
                        >
                          {tier.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </div>

              {/* Optional Modules */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mt-12 bg-gradient-to-br from-primary/5 to-primary/10 rounded-3xl p-10 border-2 border-primary/20"
              >
                <div className="text-center mb-8">
                  <h3 className="text-2xl font-bold mb-2">
                    Módulos Adicionais
                  </h3>
                  <p className="text-muted-foreground">
                    Expanda as funcionalidades conforme sua necessidade
                  </p>
                </div>
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="bg-background/80 backdrop-blur-sm rounded-2xl p-6 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Search className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold">Document Intelligence</h4>
                        <Badge variant="secondary" className="text-xs">
                          Sob consulta
                        </Badge>
                      </div>
                    </div>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          OCR automático para documentos escaneados
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Busca por conteúdo extraído
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Extração inteligente de datas
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Cobrança por página processada
                        </span>
                      </li>
                    </ul>
                  </div>
                  <div className="bg-background/80 backdrop-blur-sm rounded-2xl p-6 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <GitBranch className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold">Workflows e Aprovações</h4>
                        <Badge variant="secondary" className="text-xs">
                          Sob consulta
                        </Badge>
                      </div>
                    </div>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Políticas de aprovação customizáveis
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Múltiplos níveis de aprovação
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Triggers automáticos por contexto
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Histórico completo de aprovações
                        </span>
                      </li>
                    </ul>
                  </div>
                  <div className="bg-background/80 backdrop-blur-sm rounded-2xl p-6 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <PenTool className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold">Assinaturas Digitais</h4>
                        <Badge variant="secondary" className="text-xs">
                          Sob consulta
                        </Badge>
                      </div>
                    </div>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Certificados digitais ICP-Brasil
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Múltiplos signatários sequenciais
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Validade jurídica (Lei 14.063/2020)
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          Rastreabilidade completa
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Testimonials Section */}
        <section id="testimonials" className="py-32 px-4">
          <div className="container mx-auto max-w-6xl">
            <motion.header
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center space-y-6 mb-20"
            >
              <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
                Quem confia no Doc Era
              </h2>
              <p className="text-xl text-muted-foreground">
                Empresas de diversos segmentos transformando sua gestão
                documental
              </p>
            </motion.header>
            <div className="grid md:grid-cols-3 gap-8">
              {testimonials.map((testimonial, index) => (
                <motion.article
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="border-border h-full">
                    <CardContent className="pt-6 space-y-4">
                      <Quote
                        className="h-8 w-8 text-primary/20"
                        aria-hidden="true"
                      />
                      <blockquote className="text-muted-foreground italic">
                        {testimonial.content}
                      </blockquote>
                      <footer className="pt-4 border-t">
                        <p className="font-semibold">{testimonial.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {testimonial.role}
                        </p>
                      </footer>
                    </CardContent>
                  </Card>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* Contact Section */}
        <section id="contact" className="py-32 px-4 bg-muted/30">
          <div className="container mx-auto max-w-4xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="space-y-12"
            >
              <header className="text-center space-y-6">
                <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
                  Fale Conosco
                </h2>
                <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                  Tem dúvidas sobre o Doc Era? Envie uma mensagem e nossa equipe
                  entrará em contato com você em breve.
                </p>
              </header>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 }}
                className="bg-background rounded-3xl p-8 md:p-12 border-2 shadow-lg"
              >
                <ContactForm />
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-32 px-4 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-primary/5" />
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="container mx-auto max-w-4xl text-center space-y-12 relative z-10"
          >
            <h2 className="text-5xl md:text-6xl font-bold tracking-tight">
              Pronto para transformar sua
              <br />
              gestão documental?
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Experimente gratuitamente por 30 dias. Sem cartão de crédito, sem
              compromisso.
            </p>
            <Button
              size="lg"
              className="text-lg px-10 h-14 group"
              onClick={() => {
                trackCTAClick("Começar Agora", "final_cta");
                handleAccessApp();
              }}
            >
              Começar Agora
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <p className="text-sm text-muted-foreground">
              Implemente em minutos • Suporte em português • LGPD compliant
            </p>
          </motion.div>
        </section>

        {/* Footer - Minimalist */}
        <footer className="border-t py-16 px-4">
          <div className="container mx-auto max-w-6xl">
            <div className="grid md:grid-cols-4 gap-12 mb-12">
              <div className="space-y-4">
                <h3 className="text-3xl font-bold">Doc Era</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Gestão documental inteligente para empresas modernas
                </p>
              </div>
              {[
                {
                  title: "Produto",
                  links: ["Funcionalidades", "Preços", "Demo", "Changelog"],
                },
                {
                  title: "Empresa",
                  links: ["Sobre", "Blog", "Carreiras", "Contato"],
                },
                {
                  title: "Legal",
                  links: [
                    { name: "Termos", href: "/terms" },
                    { name: "Privacidade", href: "/privacy" },
                    { name: "LGPD", href: "/privacy#lgpd" },
                    { name: "Segurança", href: "/privacy#seguranca" },
                  ],
                },
              ].map((column, idx) => (
                <nav key={idx} className="space-y-4">
                  <h4 className="font-semibold">{column.title}</h4>
                  <ul className="space-y-2">
                    {column.links.map((link, linkIdx) => (
                      <li key={linkIdx}>
                        <a
                          href={typeof link === "string" ? "#" : link.href}
                          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => {
                            const linkName =
                              typeof link === "string" ? link : link.name;
                            trackFooterLinkClick(linkName);
                          }}
                        >
                          {typeof link === "string" ? link : link.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
            <div className="pt-8 border-t text-center text-sm text-muted-foreground">
              <p>
                © {new Date().getFullYear()} Doc Era. Todos os direitos
                reservados.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
