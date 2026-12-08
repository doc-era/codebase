"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Panel, PanelHeader, SkeletonLine } from "@/components/de";
import { ActiveBadge, PageHeader } from "@/components/customers/ui";
import { Users, ShoppingCart, ChefHat, Package } from "lucide-react";
import { useCurrentAdmin } from "@/hooks/use-current-admin";
import { ADMIN_LOGIN_PATH, hasAdminSession } from "@/lib/session";

export default function AdminDashboardPage() {
  const admin = useCurrentAdmin();
  const router = useRouter();

  useEffect(() => {
    // Missing token or a missing/corrupted admin entry: back to login.
    if (!hasAdminSession()) router.replace(ADMIN_LOGIN_PATH);
  }, [router, admin]);

  if (!admin) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Carregando">
        <SkeletonLine className="h-12 w-full max-w-[420px]" />
        <SkeletonLine className="h-28 w-full" />
        <SkeletonLine className="h-40 w-full" />
      </div>
    );
  }

  const stats = [
    { label: "Total de Usuários", icon: Users },
    { label: "Pedidos", icon: ShoppingCart },
    { label: "Cozinheiros", icon: ChefHat },
    { label: "Itens no Cardápio", icon: Package },
  ];

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader
        title={`Bem-vindo de volta, ${admin.firstName}!`}
        description="Aqui está uma visão geral do sistema"
      />

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Panel key={stat.label} className="flex flex-col gap-1 px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] leading-[18px] font-medium text-de-ink-muted">{stat.label}</span>
              <stat.icon className="size-4 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <span className="font-de-display text-2xl leading-8 font-semibold">0</span>
            <span className="text-xs leading-4 text-de-ink-subtle">Em breve</span>
          </Panel>
        ))}
      </div>

      {/* Admin Info */}
      <Panel aria-label="Informações do Administrador">
        <PanelHeader title="Informações do Administrador" description="Suas informações de perfil administrativo" />
        <dl className="m-0 grid gap-x-8 gap-y-4 px-6 py-5 md:grid-cols-2">
          <div>
            <dt className="text-[13px] leading-[18px] font-medium text-de-ink-muted">Nome Completo</dt>
            <dd className="m-0 font-medium">
              {admin.firstName} {admin.lastName}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] leading-[18px] font-medium text-de-ink-muted">Email</dt>
            <dd className="m-0 font-medium break-words">{admin.email}</dd>
          </div>
          <div>
            <dt className="text-[13px] leading-[18px] font-medium text-de-ink-muted">Status da Conta</dt>
            <dd className="m-0 mt-1">
              <ActiveBadge active={!!admin.isActive} />
            </dd>
          </div>
        </dl>
      </Panel>
    </div>
  );
}
