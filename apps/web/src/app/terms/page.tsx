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
        <div className="prose prose-lg max-w-none space-y-6 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              TERMOS DE USO – DOCERA
            </h2>
            <p>
              Estes Termos regem o acesso e o uso do site, produtos e serviços
              da DocEra (&quot;PLATAFORMA&quot;) por indivíduos e entidades
              comerciais que sejam assinantes ou licenciados
              (&quot;CLIENTE&quot;) de um ou mais dos nossos produtos ou
              serviços.
            </p>
            <p>
              Ao usar a PLATAFORMA, seja em seu nome ou em nome de uma empresa
              que você represente, você aceita estes Termos.
            </p>
          </div>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              1. CONDIÇÕES GERAIS
            </h2>
            <div className="space-y-3">
              <p>
                <strong>1.1. Capacidade.</strong> O CLIENTE declara que é maior
                de idade, capaz e legítimo para concordar com estes termos em
                nome próprio ou da empresa que representa.
              </p>
              <p>
                <strong>1.2. Licença de Uso.</strong> Após a aceitação destes
                Termos, o CLIENTE pode acessar e usar a PLATAFORMA para seus
                propósitos comerciais internos e somente conforme expressamente
                permitido nestes Termos.
              </p>
              <p>
                <strong>1.3. Violação.</strong> Qualquer violação pelo CLIENTE
                pode resultar na suspensão imediata do seu direito de utilizar a
                PLATAFORMA, bem como potencial responsabilidade por infração ou
                outras reivindicações, conforme as circunstâncias.
              </p>
              <p>
                <strong>1.4. Alterações.</strong> Estes Termos serão revisados
                periodicamente, podendo ser alterados, com adição ou exclusão de
                condições, para ajustar-se à legislação aplicável ou a exclusivo
                critério da PLATAFORMA. O CLIENTE é o único responsável pela
                ciência dos Termos, sendo que o uso contínuo implica em
                aceitação das alterações.
              </p>
              <p>
                <strong>1.5. Comunicações.</strong> Toda a comunicação entre a
                PLATAFORMA e o CLIENTE será realizada por meio de
                correspondência eletrônica, cumprindo o requisito legal de
                comunicação por escrito, cabendo ao CLIENTE manter suas
                informações de contato atualizadas junto à PLATAFORMA.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              2. SERVIÇOS PRESTADOS
            </h2>
            <p className="mb-3">
              A PLATAFORMA disponibiliza os seguintes serviços, conforme o plano
              contratado pelo CLIENTE:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>I - Plano Base:</strong> Gestão de documentos e datas.
              </li>
              <li>
                <strong>II - Assinaturas (Eletrônicas e Digitais):</strong>{" "}
                Ferramenta para coleta de assinaturas, suportando tanto a
                modalidade de assinatura eletrônica (com validação por log de
                rastreio) quanto assinatura digital (com uso de certificado
                digital ICP-Brasil, se disponibilizado pelo usuário).
              </li>
              <li>
                <strong>III - Busca Inteligente (OCR):</strong> Realização de
                reconhecimento óptico de caracteres para indexação e busca de
                termos.
              </li>
              <li>
                <strong>IV - Módulo de Gestão de Clientes:</strong> Cadastro de
                clientes (CRM básico), vinculação de documentos e acompanhamento
                de evolução.
              </li>
              <li>
                <strong>V - Document Workflow:</strong> Gestão de fluxo de
                documentos, aprovações entre setores e gestão de prazos.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              3. PAGAMENTO, PLANOS E RENOVAÇÃO
            </h2>
            <div className="space-y-3">
              <p>
                <strong>3.1. Faturamento.</strong> O pagamento pelo uso da
                PLATAFORMA poderá ser realizado via cartão de crédito, Pix ou
                boleto bancário, processados diretamente na interface da
                PLATAFORMA. O CLIENTE concorda em fornecer informações de
                pagamento válidas e atualizadas.
              </p>
              <p>
                <strong>3.2. Renovação Automática.</strong> Para garantir a
                continuidade dos serviços, os planos de assinatura são renovados
                automaticamente ao final de cada período de vigência (seja
                mensal ou anual) pelo mesmo período anterior, a menos que o
                CLIENTE cancele a assinatura através das configurações da conta
                antes da data de renovação.
              </p>
              <p>
                <strong>3.3. Inadimplência.</strong> Em caso de falha no
                pagamento, a PLATAFORMA reserva-se o direito de suspender o
                acesso aos serviços até a regularização dos valores pendentes.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              4. TESTE GRATUITO (TRIAL)
            </h2>
            <div className="space-y-3">
              <p>
                <strong>4.1. Período de Teste.</strong> A PLATAFORMA poderá
                oferecer um período de teste gratuito de 7 (sete) dias para
                novos CLIENTES.
              </p>
              <p>
                <strong>4.2. Limitação de Garantia no Teste.</strong> Durante o
                teste gratuito, os serviços são fornecidos &quot;no estado em
                que se encontram&quot;, sem qualquer garantia de nível de
                serviço (SLA) ou suporte dedicado.
              </p>
              <p>
                <strong>4.3. Bloqueio de Acesso.</strong> Ao término do período
                de 7 (sete) dias, caso não haja a contratação de um plano pago,
                o acesso à conta e aos documentos nela inseridos será
                imediatamente bloqueado. O acesso será restabelecido
                integralmente caso o CLIENTE efetue a contratação de um plano
                pago dentro do período de retenção descrito abaixo.
              </p>
              <p>
                <strong>4.4. Retenção e Exclusão Definitiva.</strong> Os
                documentos e dados inseridos na PLATAFORMA durante o período de
                teste serão mantidos armazenados (em estado de bloqueio) pelo
                prazo de 3 (três) meses contados a partir do fim do teste. Findo
                este prazo sem que haja a contratação de um plano, todos os
                dados serão permanentemente excluídos, sem possibilidade de
                recuperação.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              5. PROPRIEDADE INTELECTUAL E RECURSOS BETA
            </h2>
            <div className="space-y-3">
              <p>
                <strong>5.1. Titularidade.</strong> O CLIENTE reconhece que a
                PLATAFORMA contém materiais proprietários protegidos por leis
                aplicáveis. Todos os direitos presentes e futuros relativos à
                tecnologia, incluindo software, designs, melhorias e processos
                relacionados, pertencem única e exclusivamente à PLATAFORMA.
                Nada nestes Termos deve ser interpretado como transferência de
                titularidade ao CLIENTE. A PLATAFORMA reserva-se todos os
                direitos não concedidos expressamente.
              </p>
              <p>
                <strong>5.2. Programas Beta.</strong> A PLATAFORMA pode
                disponibilizar funcionalidades em estágio de teste
                (&quot;Recursos Beta&quot;) para CLIENTES que optarem por ativar
                essa opção nas configurações. O CLIENTE reconhece que os
                Recursos Beta podem conter erros, ser instáveis e são fornecidos
                para fins de avaliação, sem garantias de desempenho. O feedback
                fornecido pelo CLIENTE sobre tais recursos torna-se propriedade
                da PLATAFORMA.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              6. PROTEÇÃO DE DADOS E PRIVACIDADE (LGPD)
            </h2>
            <div className="space-y-3">
              <p>
                <strong>6.1. Conformidade.</strong> As partes comprometem-se a
                cumprir a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
              </p>
              <p>
                <strong>6.2. Responsabilidade do Cliente.</strong> O CLIENTE
                atua como Controlador dos dados pessoais inseridos na PLATAFORMA
                (incluindo dados processados via OCR ou cadastrados no Módulo de
                Gestão de Clientes). É responsabilidade exclusiva do CLIENTE
                garantir que possui a base legal necessária (como consentimento)
                para coletar e processar esses dados na PLATAFORMA.
              </p>
              <p>
                <strong>6.3. Papel da Plataforma.</strong> A PLATAFORMA atua
                como Operadora, processando os dados apenas para a finalidade de
                prestação dos serviços contratados, garantindo a adoção de
                medidas de segurança técnicas e administrativas aptas a proteger
                os dados pessoais.
              </p>
              <p>
                <strong>6.4. Política de Privacidade.</strong> O tratamento
                detalhado dos dados é regido pela Política de Privacidade da
                DocEra, disponível em link específico na PLATAFORMA.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              7. RESPONSABILIDADES E RESTRIÇÕES
            </h2>
            <div className="space-y-3">
              <p>
                <strong>7.1. Uso Aceitável.</strong> O CLIENTE concorda em não
                utilizar a PLATAFORMA para: (a) armazenar ou transmitir material
                ilegal, difamatório ou que viole direitos de terceiros; (b)
                realizar engenharia reversa ou tentar acessar o código-fonte da
                PLATAFORMA; (c) revender ou sublicenciar os serviços sem
                autorização expressa.
              </p>
              <p>
                <strong>7.2. Conteúdo do Cliente.</strong> O CLIENTE é o único
                responsável pela precisão, qualidade, integridade e legalidade
                dos documentos e dados inseridos na PLATAFORMA. A PLATAFORMA não
                monitora o conteúdo dos documentos, exceto quando necessário
                para suporte técnico ou cumprimento legal.
              </p>
              <p>
                <strong>7.3. Precisão do OCR.</strong> O recurso de Busca
                Inteligente (OCR) depende da qualidade legível dos documentos
                originais fornecidos pelo CLIENTE. A PLATAFORMA não garante
                precisão de 100% (cem por cento) na conversão de caracteres e
                isenta-se de responsabilidade por falhas na indexação ou busca
                decorrentes de documentos manuscritos, rasurados, com baixa
                resolução, sombras ou fontes não padronizadas. O CLIENTE deve
                verificar as informações críticas extraídas antes de
                utilizá-las.
              </p>
              <p>
                <strong>7.4. Garantias e Limitação de Responsabilidade.</strong>{" "}
                A PLATAFORMA garante empregar esforços comercialmente razoáveis
                para manter os serviços disponíveis. No entanto, o serviço é
                fornecido &quot;como está&quot;. Na extensão máxima permitida
                por lei, a responsabilidade total da PLATAFORMA perante o
                CLIENTE por quaisquer danos diretos ou indiretos limitar-se-á ao
                valor total pago pelo CLIENTE à PLATAFORMA nos 12 (doze) meses
                anteriores ao evento gerador do dano.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              8. CONFIDENCIALIDADE
            </h2>
            <div className="space-y-3">
              <p>
                <strong>8.1. Definição.</strong> Informações Confidenciais
                englobam quaisquer dados não públicos, documentos, estratégias
                de negócios ou segredos comerciais revelados por uma parte à
                outra no decorrer da utilização da PLATAFORMA.
              </p>
              <p>
                <strong>8.2. Obrigação.</strong> As partes concordam em manter o
                sigilo absoluto sobre as Informações Confidenciais recebidas,
                não as divulgando a terceiros (exceto quando necessário para a
                prestação do serviço ou exigido por lei) e protegendo-as com o
                mesmo nível de cuidado que dispensam às suas próprias
                informações confidenciais.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              9. INDENIZAÇÃO
            </h2>
            <p>
              <strong>9.1.</strong> O CLIENTE concorda em defender, indenizar e
              isentar a PLATAFORMA, seus sócios, diretores e colaboradores de
              quaisquer reclamações, perdas, danos, responsabilidades ou
              despesas (incluindo honorários advocatícios razoáveis) decorrentes
              de: (a) violação destes Termos pelo CLIENTE; (b) violação de
              direitos de terceiros ou leis aplicáveis pelo CLIENTE ao utilizar
              a PLATAFORMA; ou (c) natureza e conteúdo dos dados ou documentos
              inseridos pelo CLIENTE na PLATAFORMA.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-foreground">
              10. DISPOSIÇÕES FINAIS
            </h2>
            <div className="space-y-3">
              <p>
                <strong>10.1. Independência.</strong> A nulidade ou
                inexequibilidade de qualquer disposição destes Termos não
                afetará a validade das demais disposições.
              </p>
              <p>
                <strong>10.2. Foro.</strong> As partes elegem o Foro da Comarca
                de Brasília/DF, com renúncia expressa a qualquer outro, por mais
                privilegiado que seja, para dirimir quaisquer questões oriundas
                destes Termos.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
