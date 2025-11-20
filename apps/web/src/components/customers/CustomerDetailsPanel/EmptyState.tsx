"use client";

import { UserCircle } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function EmptyState() {
  return (
    <div className="flex items-center justify-center h-full p-4 sm:p-8">
      <Empty className="py-8 sm:py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UserCircle className="h-8 w-8 sm:h-10 sm:w-10" />
          </EmptyMedia>
          <EmptyTitle>Selecione um cliente para ver detalhes</EmptyTitle>
          <EmptyDescription>
            Clique em um cliente na lista para visualizar informações e gerenciar
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}

