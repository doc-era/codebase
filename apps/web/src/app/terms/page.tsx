import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Termos de Uso - Doc Era",
  description:
    "Termos de uso da plataforma Doc Era - Gestão documental empresarial",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-4xl px-4 py-12">
        {/* Header */}
        <div className="mb-8">
          <Button variant="ghost" asChild className="mb-6">
            <Link href="/" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Voltar ao início
            </Link>
          </Button>
          <h1 className="text-4xl font-bold mb-4">Termos de Uso</h1>
          <p className="text-muted-foreground">
            Última atualização: {new Date().toLocaleDateString("pt-BR")}
          </p>
        </div>

        {/* Content */}
        <div className="prose prose-lg max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">
              1. Aceitação dos Termos
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Ao acessar e utilizar a plataforma Doc Era, você concorda em
              cumprir e estar vinculado aos presentes Termos de Uso. Se você não
              concordar com qualquer parte destes termos, não deve utilizar
              nossos serviços.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              2. Descrição do Serviço
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              O Doc Era é uma plataforma de gestão documental empresarial que
              oferece:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
              <li>Gestão de documentos com versionamento automático</li>
              <li>Sistema de permissões granular para controle de acesso</li>
              <li>Gestão de organizações e departamentos</li>
              <li>Armazenamento seguro na nuvem</li>
              <li>
                Módulo de Document Intelligence com OCR e extração de datas
              </li>
              <li>Sistema de assinaturas e pagamentos integrado</li>
              <li>Notificações e lembretes automáticos</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              3. Contas de Usuário
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>3.1 Registro:</strong> Para utilizar nossos serviços,
                você deve criar uma conta fornecendo informações precisas e
                atualizadas. Você é responsável por manter a confidencialidade
                de suas credenciais de acesso.
              </p>
              <p>
                <strong>3.2 Verificação:</strong> Reservamo-nos o direito de
                verificar a identidade dos usuários e suspender contas que
                violem estes termos.
              </p>
              <p>
                <strong>3.3 Responsabilidades:</strong> Você é responsável por
                todas as atividades que ocorrem em sua conta e deve
                notificar-nos imediatamente sobre qualquer uso não autorizado.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              4. Gestão de Organizações
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>4.1 Multi-tenancy:</strong> O Doc Era permite que
                usuários façam parte de múltiplas organizações, com isolamento
                completo de dados entre elas.
              </p>
              <p>
                <strong>4.2 Administração:</strong> Cada organização possui
                administradores responsáveis por gerenciar membros, permissões e
                configurações.
              </p>
              <p>
                <strong>4.3 Convites:</strong> Novos membros podem ser
                convidados através do sistema de convites por email, com
                controle de permissões definido pelos administradores.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              5. Gestão de Documentos
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>5.1 Upload e Armazenamento:</strong> Você pode fazer
                upload de documentos de diversos formatos. Os arquivos são
                armazenados de forma segura na nuvem com criptografia.
              </p>
              <p>
                <strong>5.2 Versionamento:</strong> O sistema mantém histórico
                completo de alterações, permitindo visualizar e restaurar
                versões anteriores.
              </p>
              <p>
                <strong>5.3 Organização:</strong> Documentos podem ser
                organizados em pastas hierárquicas e compartilhados entre
                departamentos conforme permissões definidas.
              </p>
              <p>
                <strong>5.4 Document Intelligence:</strong> O módulo opcional de
                Document Intelligence processa documentos escaneados usando OCR,
                extrai texto e identifica datas importantes automaticamente.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              6. Assinaturas e Pagamentos
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>6.1 Trial Gratuito:</strong> Oferecemos 30 dias de trial
                gratuito para experimentar todas as funcionalidades sem
                compromisso.
              </p>
              <p>
                <strong>6.2 Processamento de Pagamentos:</strong> Utilizamos o
                Stripe para processamento seguro de pagamentos. Você concorda
                com os termos de serviço do Stripe.
              </p>
              <p>
                <strong>6.3 Cobrança:</strong> As assinaturas são cobradas
                mensalmente. O preço base inclui armazenamento até o limite
                definido no plano, com cobrança adicional por uso excedente.
              </p>
              <p>
                <strong>6.4 Cancelamento:</strong> Você pode cancelar sua
                assinatura a qualquer momento. O acesso será mantido até o fim
                do período pago.
              </p>
              <p>
                <strong>6.5 Reembolsos:</strong> Não oferecemos reembolsos para
                períodos já utilizados, exceto conforme exigido por lei.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Limites de Uso</h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>7.1 Armazenamento:</strong> Cada plano inclui um limite
                de armazenamento. Uso excedente será cobrado conforme tabela de
                preços vigente.
              </p>
              <p>
                <strong>7.2 Document Intelligence:</strong> O processamento OCR
                é cobrado por página processada, conforme especificado no
                módulo.
              </p>
              <p>
                <strong>7.3 Uso Aceitável:</strong> Você concorda em não
                utilizar a plataforma para atividades ilegais, maliciosas ou que
                violem direitos de terceiros.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              8. Propriedade Intelectual
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>8.1 Sua Propriedade:</strong> Você mantém todos os
                direitos sobre seus documentos e dados. Não reivindicamos
                propriedade sobre seu conteúdo.
              </p>
              <p>
                <strong>8.2 Nossa Propriedade:</strong> A plataforma Doc Era,
                incluindo software, design e funcionalidades, é nossa
                propriedade intelectual.
              </p>
              <p>
                <strong>8.3 Licença:</strong> Concedemos a você uma licença
                limitada, não exclusiva e revogável para utilizar nossos
                serviços conforme estes termos.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              9. Privacidade e Proteção de Dados
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              O tratamento de seus dados pessoais é regido por nossa Política de
              Privacidade, que está em conformidade com a Lei Geral de Proteção
              de Dados (LGPD). Ao utilizar nossos serviços, você concorda com o
              processamento de seus dados conforme descrito na Política de
              Privacidade.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              10. Limitação de Responsabilidade
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>10.1 Serviço &quot;Como Está&quot;:</strong> Nossos
                serviços são fornecidos &quot;como estão&quot;, sem garantias de
                qualquer tipo.
              </p>
              <p>
                <strong>10.2 Limitação:</strong> Nossa responsabilidade é
                limitada ao valor pago por você nos 12 meses anteriores ao
                evento que deu origem à reclamação.
              </p>
              <p>
                <strong>10.3 Exclusões:</strong> Não nos responsabilizamos por
                danos indiretos, consequenciais, especiais ou punitivos.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">
              11. Suspensão e Rescisão
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                <strong>11.1 Suspensão:</strong> Podemos suspender sua conta
                imediatamente se você violar estes termos ou por motivos de
                segurança.
              </p>
              <p>
                <strong>11.2 Rescisão:</strong> Qualquer uma das partes pode
                rescindir estes termos a qualquer momento, com ou sem causa.
              </p>
              <p>
                <strong>11.3 Efeitos:</strong> Após a rescisão, seu acesso aos
                serviços será encerrado, mas você poderá exportar seus dados por
                30 dias.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">12. Modificações</h2>
            <p className="text-muted-foreground leading-relaxed">
              Reservamo-nos o direito de modificar estes termos a qualquer
              momento. Notificaremos sobre mudanças significativas através da
              plataforma ou por email. O uso continuado dos serviços após as
              modificações constitui aceitação dos novos termos.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">13. Lei Aplicável</h2>
            <p className="text-muted-foreground leading-relaxed">
              Estes termos são regidos pelas leis brasileiras. Qualquer disputa
              será resolvida nos tribunais competentes do Brasil.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">14. Contato</h2>
            <p className="text-muted-foreground leading-relaxed">
              Para questões relacionadas a estes Termos de Uso, entre em contato
              conosco através do email: legal@docera.com.br
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
