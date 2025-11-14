import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default async function AuditPage({ params }: Props) {
  const { orgId } = await params;

  // Redireciona para a página de logs por padrão
  redirect(`/dashboard/${orgId}/audit/logs`);
}
