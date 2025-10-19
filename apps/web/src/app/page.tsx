"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Shield,
  Building2,
  HardDrive,
  Users,
  CheckCircle2,
  ArrowRight,
  Quote,
  Clock,
  Sparkles,
} from "lucide-react";

export default function Home() {
  const router = useRouter();

  const handleAccessApp = () => {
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

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const features = [
    {
      icon: FileText,
      title: "Gestão de Documentos",
      description:
        "Versionamento automático, organização em pastas e histórico completo de alterações para auditoria e compliance.",
    },
    {
      icon: Shield,
      title: "Sistema de Permissões",
      description:
        "Controle granular de acesso. Defina exatamente quem pode visualizar, editar ou excluir cada documento.",
    },
    {
      icon: Building2,
      title: "Múltiplas Organizações",
      description:
        "Isolamento completo entre empresas. Cada organização opera de forma independente e segura.",
    },
    {
      icon: HardDrive,
      title: "Armazenamento Escalável",
      description:
        "Comece com 100 GB incluídos e pague apenas pelo que exceder. Modelo pay-as-you-grow transparente.",
    },
    {
      icon: Users,
      title: "Gestão de Departamentos",
      description:
        "Estruture sua organização por áreas e controle o acesso a documentos por departamento.",
    },
  ];

  const pricingFeatures = [
    "100 GB de armazenamento incluídos",
    "Usuários e departamentos ilimitados",
    "Versionamento automático de documentos",
    "Sistema de permissões granular",
    "Trial period sem necessidade de cartão",
    "Cancele quando quiser, sem taxas",
  ];

  const testimonials = [
    {
      name: "Carlos Mendes",
      role: "Sócio, Mendes & Associados Advocacia",
      content:
        "O docera transformou a forma como gerenciamos nossos processos. O controle de acesso e o versionamento de documentos trouxeram segurança e organização que não tínhamos antes.",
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
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b">
        <div className="container mx-auto px-4 py-20 md:py-32">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="flex gap-2 justify-center flex-wrap">
              <Badge variant="secondary" className="text-sm">
                Gestão Documental Empresarial
              </Badge>
              <Badge className="text-sm">
                <Sparkles className="h-3 w-3 mr-1" />
                30 Dias Grátis
              </Badge>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              Docera
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground font-light">
              Gestão Documental para a Nova Era
            </p>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Centralize documentos, gerencie equipes e controle acessos com
              segurança. Uma plataforma completa para empresas que valorizam
              organização e compliance.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4">
              <Button
                size="lg"
                className="text-lg px-8 h-12"
                onClick={handleAccessApp}
              >
                Acessar o App
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-8 h-12"
                onClick={() => scrollToSection("features")}
              >
                Saiba Mais
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Funcionalidades Principais
            </h2>
            <p className="text-lg text-muted-foreground">
              Ferramentas completas para gestão documental e colaboração entre
              equipes
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {features.map((feature, index) => (
              <Card
                key={index}
                className="border-border hover:shadow-lg transition-shadow"
              >
                <CardHeader>
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 md:py-32 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Precificação Transparente
            </h2>
            <p className="text-lg text-muted-foreground">
              Pague apenas pelo que usar, sem contratos longos ou taxas ocultas
            </p>
          </div>

          {/* Trial Period Card */}
          <div className="max-w-4xl mx-auto mb-8">
            <Card className="border-2 border-primary bg-primary/5">
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Clock className="h-6 w-6 text-primary" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-2xl font-bold">
                          Período de Trial - 30 Dias
                        </h3>
                        <Badge>Grátis</Badge>
                      </div>
                      <p className="text-muted-foreground">
                        Experimente todas as funcionalidades do Docera por 30
                        dias, completamente grátis. Sem necessidade de cartão de
                        crédito para começar.
                      </p>
                      <ul className="space-y-2 pt-2">
                        <li className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>
                            Acesso completo a todas as funcionalidades durante
                            30 dias
                          </span>
                        </li>
                        <li className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>
                            Sem necessidade de cartão de crédito para ativar o
                            trial
                          </span>
                        </li>
                        <li className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>
                            Cancele a qualquer momento, sem compromisso
                          </span>
                        </li>
                        <li className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>
                            Ao ativar a assinatura, o tempo restante do trial é
                            respeitado
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>
                  <Button
                    size="lg"
                    className="flex-shrink-0"
                    onClick={handleAccessApp}
                  >
                    Começar Trial
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
            <Card className="border-2">
              <CardHeader>
                <CardTitle className="text-2xl">Modelo Flexível</CardTitle>
                <p className="text-muted-foreground">
                  Adicione ou remova módulos conforme necessário
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {pricingFeatures.map((feature, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-sm">{feature}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-2 border-primary">
              <CardHeader>
                <Badge className="w-fit mb-2">Armazenamento Escalável</Badge>
                <CardTitle className="text-2xl">Storage Tiers</CardTitle>
                <p className="text-muted-foreground">
                  Quanto mais usa, mais econômico fica
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2 border-b">
                    <span className="font-medium">0-100 GB</span>
                    <Badge variant="secondary">R$ 50,00</Badge>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b">
                    <span className="text-sm">101-500 GB</span>
                    <span className="text-sm font-medium">R$ 0,10/GB</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b">
                    <span className="text-sm">501-2000 GB</span>
                    <span className="text-sm font-medium">R$ 0,08/GB</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm">2001+ GB</span>
                    <span className="text-sm font-medium">R$ 0,05/GB</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground pt-2">
                  Cobrança calculada ao final do período de faturamento
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Quem Confia no Docera
            </h2>
            <p className="text-lg text-muted-foreground">
              Empresas de diversos segmentos transformando sua gestão documental
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {testimonials.map((testimonial, index) => (
              <Card key={index} className="border-border">
                <CardContent className="pt-6 space-y-4">
                  <Quote className="h-8 w-8 text-primary/20" />
                  <p className="text-muted-foreground italic">
                    {testimonial.content}
                  </p>
                  <div className="pt-4 border-t">
                    <p className="font-semibold">{testimonial.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {testimonial.role}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 md:py-32 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center space-y-8">
            <h2 className="text-3xl md:text-4xl font-bold">
              Pronto para Começar?
            </h2>
            <p className="text-lg opacity-90">
              Experimente o Docera gratuitamente por 30 dias e transforme a
              gestão documental da sua empresa
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Button
                size="lg"
                variant="secondary"
                className="text-lg px-8 h-12"
                onClick={handleAccessApp}
              >
                Começar Trial Grátis
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <p className="text-sm opacity-75">
                Sem cartão de crédito • 30 dias grátis
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-8">
            <div className="space-y-4">
              <h3 className="text-2xl font-bold">docera</h3>
              <p className="text-sm text-muted-foreground">
                Gestão documental para a nova era empresarial
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Produto</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <button
                    onClick={() => scrollToSection("features")}
                    className="hover:text-foreground transition-colors"
                  >
                    Funcionalidades
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => scrollToSection("pricing")}
                    className="hover:text-foreground transition-colors"
                  >
                    Preços
                  </button>
                </li>
                <li>
                  <button
                    onClick={handleAccessApp}
                    className="hover:text-foreground transition-colors"
                  >
                    Acessar App
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Empresa</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    Sobre
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    Contato
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    Suporte
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    Termos de Uso
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    Privacidade
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-foreground transition-colors"
                  >
                    LGPD
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="max-w-6xl mx-auto mt-12 pt-8 border-t text-center text-sm text-muted-foreground">
            <p>
              © {new Date().getFullYear()} docera. Todos os direitos
              reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
