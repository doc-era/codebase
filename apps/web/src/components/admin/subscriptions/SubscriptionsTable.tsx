"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Subscription, SubscriptionStatus } from "@/types/subscription";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";

interface SubscriptionsTableProps {
  subscriptions: Subscription[];
}

const statusColors: Record<SubscriptionStatus, string> = {
  trial: "bg-blue-100 text-blue-800",
  active: "bg-green-100 text-green-800",
  past_due: "bg-yellow-100 text-yellow-800",
  canceled: "bg-red-100 text-red-800",
  paused: "bg-gray-100 text-gray-800",
};

const statusLabels: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  active: "Ativa",
  past_due: "Vencida",
  canceled: "Cancelada",
  paused: "Pausada",
};

export function SubscriptionsTable({ subscriptions }: SubscriptionsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Organização</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Produtos</TableHead>
          <TableHead>Trial</TableHead>
          <TableHead>Próximo Período</TableHead>
          <TableHead>Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {subscriptions.map((subscription) => (
          <TableRow key={subscription.id}>
            <TableCell className="font-medium">
              {subscription.organization?.name || "-"}
            </TableCell>
            <TableCell>
              <Badge className={statusColors[subscription.status]}>
                {statusLabels[subscription.status]}
              </Badge>
            </TableCell>
            <TableCell>
              {subscription.products?.length || 0} produto(s)
            </TableCell>
            <TableCell>
              {subscription.trialEndsAt
                ? format(new Date(subscription.trialEndsAt), "dd/MM/yyyy", {
                    locale: ptBR,
                  })
                : "-"}
            </TableCell>
            <TableCell>
              {subscription.currentPeriodEnd
                ? format(
                    new Date(subscription.currentPeriodEnd),
                    "dd/MM/yyyy",
                    { locale: ptBR }
                  )
                : "-"}
            </TableCell>
            <TableCell>
              <Link
                href={`/admin/dashboard/subscriptions/${subscription.id}`}
                className="text-primary hover:underline"
              >
                Ver detalhes
              </Link>
            </TableCell>
          </TableRow>
        ))}
        {subscriptions.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={6}
              className="text-center text-muted-foreground"
            >
              Nenhuma assinatura encontrada
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
