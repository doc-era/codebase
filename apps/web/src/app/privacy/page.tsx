import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de Privacidade - Doc Era",
  description:
    "Política de privacidade da plataforma Doc Era - Conformidade com LGPD",
};
import { TextPage } from "@/components/public/TextPage";

export default function PrivacyPage() {
  return (
    <TextPage title="Política de Privacidade" meta="Última atualização: 23 de outubro de 2025">

          <section>
            <h2>1. Introdução</h2>
            <p>
              Esta Política de Privacidade descreve como o Docera coleta, usa,
              armazena e protege suas informações pessoais. Estamos
              comprometidos em proteger sua privacidade e cumprir a Lei Geral de
              Proteção de Dados (LGPD) e outras leis aplicáveis de proteção de
              dados.
            </p>
          </section>

          <section>
            <h2>
              2. Informações que Coletamos
            </h2>
            <div>
              <div>
                <h3>
                  2.1 Informações Pessoais
                </h3>
                <ul>
                  <li>Nome completo e endereço de email</li>
                  <li>
                    Informações de perfil (cargo, departamento, foto opcional)
                  </li>
                  <li>Dados de autenticação (senhas criptografadas)</li>
                  <li>Informações de contato da organização</li>
                </ul>
              </div>

              <div>
                <h3>2.2 Dados de Uso</h3>
                <ul>
                  <li>Logs de acesso e atividades na plataforma</li>
                  <li>Informações sobre documentos acessados e modificados</li>
                  <li>Dados de navegação e interação com a interface</li>
                  <li>Métricas de uso de armazenamento e funcionalidades</li>
                </ul>
              </div>

              <div>
                <h3>
                  2.3 Conteúdo de Documentos
                </h3>
                <ul>
                  <li>Documentos enviados para a plataforma</li>
                  <li>Texto extraído por OCR (Document Intelligence)</li>
                  <li>
                    Metadados dos arquivos (nome, tamanho, tipo, data de
                    criação)
                  </li>
                  <li>Datas importantes identificadas automaticamente</li>
                </ul>
              </div>

              <div>
                <h3>
                  2.4 Dados de Pagamento
                </h3>
                <ul>
                  <li>Informações de faturamento processadas pelo Stripe</li>
                  <li>Histórico de transações e assinaturas</li>
                  <li>Dados de uso para cobrança (armazenamento, OCR)</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2>
              3. Como Utilizamos suas Informações
            </h2>
            <div>
              <div>
                <h3>
                  3.1 Prestação de Serviços
                </h3>
                <ul>
                  <li>Fornecer acesso à plataforma e funcionalidades</li>
                  <li>Processar e armazenar seus documentos</li>
                  <li>Executar OCR e extração de dados quando solicitado</li>
                  <li>Gerenciar permissões e controle de acesso</li>
                  <li>Enviar notificações e lembretes</li>
                </ul>
              </div>

              <div>
                <h3>
                  3.2 Melhoria dos Serviços
                </h3>
                <ul>
                  <li>Analisar padrões de uso para otimizar funcionalidades</li>
                  <li>Desenvolver novos recursos e melhorias</li>
                  <li>Monitorar performance e estabilidade do sistema</li>
                  <li>Realizar testes e pesquisas de usabilidade</li>
                </ul>
              </div>

              <div>
                <h3>3.3 Comunicação</h3>
                <ul>
                  <li>Enviar atualizações sobre o serviço</li>
                  <li>Notificar sobre mudanças nos termos ou políticas</li>
                  <li>Responder a solicitações de suporte</li>
                  <li>Comunicar sobre novos recursos e funcionalidades</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2>
              4. Base Legal para Processamento
            </h2>
            <div>
              <p>
                <strong>Execução de Contrato:</strong> Processamos seus dados
                para fornecer os serviços contratados e cumprir nossas
                obrigações contratuais.
              </p>
              <p>
                <strong>Interesse Legítimo:</strong> Utilizamos dados para
                melhorar nossos serviços, garantir segurança e prevenir fraudes.
              </p>
              <p>
                <strong>Consentimento:</strong> Para funcionalidades opcionais
                como Document Intelligence, solicitamos seu consentimento
                específico.
              </p>
              <p>
                <strong>Obrigação Legal:</strong> Mantemos registros conforme
                exigido por lei e para fins de auditoria.
              </p>
            </div>
          </section>

          <section>
            <h2>
              5. Compartilhamento de Informações
            </h2>
            <div>
              <p>
                <strong>5.1 Prestadores de Serviços:</strong> Compartilhamos
                dados com terceiros que nos auxiliam na prestação dos serviços:
              </p>
              <ul>
                <li>
                  <strong>Stripe:</strong> Processamento de pagamentos e
                  cobrança
                </li>
                <li>
                  <strong>AWS (Amazon Web Services):</strong> Armazenamento e
                  infraestrutura de nuvem
                </li>
                <li>
                  <strong>Provedores de Email:</strong> Envio de notificações e
                  comunicações
                </li>
              </ul>

              <p>
                <strong>5.2 Membros da Organização:</strong> Documentos e
                informações são compartilhados conforme permissões definidas
                pelos administradores da organização.
              </p>

              <p>
                <strong>5.3 Obrigação Legal:</strong> Podemos divulgar
                informações quando exigido por lei ou para proteger nossos
                direitos legais.
              </p>

              <p>
                <strong>5.4 Transferência de Negócio:</strong> Em caso de fusão,
                aquisição ou venda de ativos, suas informações podem ser
                transferidas como parte da transação.
              </p>
            </div>
          </section>

          <section id="seguranca">
            <h2>
              6. Segurança dos Dados
            </h2>
            <div>
              <p>
                <strong>6.1 Medidas Técnicas:</strong> Implementamos medidas de
                segurança robustas, incluindo:
              </p>
              <ul>
                <li>Criptografia de dados em trânsito e em repouso</li>
                <li>Controle de acesso baseado em permissões</li>
                <li>Monitoramento contínuo de segurança</li>
                <li>Backups regulares e seguros</li>
                <li>Atualizações regulares de segurança</li>
              </ul>

              <p>
                <strong>6.2 Medidas Organizacionais:</strong> Limitamos o acesso
                aos dados pessoais apenas a funcionários autorizados que
                precisam dessas informações para realizar suas funções.
              </p>

              <p>
                <strong>6.3 Isolamento de Dados:</strong> Cada organização
                possui isolamento completo de dados, garantindo que informações
                de uma empresa não sejam acessíveis por outras.
              </p>
            </div>
          </section>

          <section>
            <h2>
              7. Retenção de Dados
            </h2>
            <div>
              <p>
                <strong>7.1 Dados Pessoais:</strong> Mantemos suas informações
                pessoais enquanto sua conta estiver ativa e por até 2 anos após
                o encerramento, conforme exigido por lei.
              </p>
              <p>
                <strong>7.2 Documentos:</strong> Seus documentos são mantidos
                conforme sua preferência. Você pode excluí-los a qualquer
                momento.
              </p>
              <p>
                <strong>7.3 Dados de Uso:</strong> Logs e métricas são mantidos
                por até 1 ano para fins de análise e melhoria dos serviços.
              </p>
              <p>
                <strong>7.4 Dados de Pagamento:</strong> Informações financeiras
                são mantidas conforme exigido por lei fiscal (até 5 anos).
              </p>
            </div>
          </section>

          <section id="lgpd">
            <h2>
              8. Seus Direitos (LGPD)
            </h2>
            <div>
              <p>
                <strong>8.1 Acesso:</strong> Você pode solicitar informações
                sobre quais dados pessoais possuímos sobre você.
              </p>
              <p>
                <strong>8.2 Correção:</strong> Você pode solicitar a correção de
                dados incompletos, inexatos ou desatualizados.
              </p>
              <p>
                <strong>8.3 Exclusão:</strong> Você pode solicitar a exclusão de
                dados pessoais desnecessários, excessivos ou tratados em
                desconformidade com a LGPD.
              </p>
              <p>
                <strong>8.4 Portabilidade:</strong> Você pode solicitar a
                portabilidade de seus dados para outro fornecedor de serviços.
              </p>
              <p>
                <strong>8.5 Revogação de Consentimento:</strong> Você pode
                revogar seu consentimento a qualquer momento para
                funcionalidades opcionais.
              </p>
              <p>
                <strong>8.6 Oposição:</strong> Você pode se opor ao tratamento
                de dados baseado em interesse legítimo.
              </p>
            </div>
          </section>

          <section>
            <h2>
              9. Cookies e Tecnologias Similares
            </h2>
            <div>
              <p>
                <strong>9.1 Cookies Essenciais:</strong> Utilizamos cookies
                necessários para o funcionamento da plataforma, incluindo
                autenticação e preferências de sessão.
              </p>
              <p>
                <strong>9.2 Cookies de Análise:</strong> Utilizamos cookies para
                analisar o uso da plataforma e melhorar nossos serviços.
              </p>
              <p>
                <strong>9.3 Controle de Cookies:</strong> Você pode controlar
                cookies através das configurações do seu navegador, mas isso
                pode afetar a funcionalidade da plataforma.
              </p>
            </div>
          </section>

          <section>
            <h2>
              10. Transferência Internacional
            </h2>
            <p>
              Alguns de nossos prestadores de serviços (como AWS e Stripe) podem
              estar localizados fora do Brasil. Quando transferimos dados
              internacionalmente, garantimos que existam salvaguardas adequadas,
              incluindo cláusulas contratuais padrão aprovadas pela ANPD ou
              outros mecanismos de proteção reconhecidos.
            </p>
          </section>

          <section>
            <h2>
              11. Menores de Idade
            </h2>
            <p>
              Nossos serviços não são direcionados a menores de 18 anos. Não
              coletamos intencionalmente informações pessoais de menores. Se
              tomarmos conhecimento de que coletamos dados de um menor,
              tomaremos medidas para excluir essas informações.
            </p>
          </section>

          <section>
            <h2>
              12. Alterações nesta Política
            </h2>
            <p>
              Podemos atualizar esta Política de Privacidade periodicamente.
              Notificaremos sobre mudanças significativas através da plataforma
              ou por email. Recomendamos que você revise esta política
              regularmente para se manter informado sobre como protegemos suas
              informações.
            </p>
          </section>

          <section>
            <h2>13. Contato e DPO</h2>
            <div>
              <p>
                Para exercer seus direitos ou esclarecer dúvidas sobre esta
                Política de Privacidade, entre em contato conosco:
              </p>
              <div>
                <p>
                  <strong>Email:</strong> privacidade@docera.com.br
                </p>
                <p>
                  <strong>Encarregado de Dados (DPO):</strong> dpo@docera.com.br
                </p>
                <p>
                  <strong>Endereço:</strong> [Endereço da empresa]
                </p>
                <p>
                  <strong>Telefone:</strong> [Telefone de contato]
                </p>
              </div>
              <p>
                Você também pode apresentar reclamações à Autoridade Nacional de
                Proteção de Dados (ANPD) se considerar que seus direitos não
                foram respeitados.
              </p>
            </div>
          </section>
    </TextPage>
  );
}
