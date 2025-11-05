"use client";

import { TrashList } from "@/components/trash/TrashList";
import { EmptyTrashDialog } from "@/components/trash/EmptyTrashDialog";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function TrashPage({ params }: Props) {
  const { orgId } = use(params);

  return (
    <div className="space-y-6 @container">
      <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
        <div>
          <h1 className="text-2xl @[600px]:text-3xl font-bold tracking-tight">
            Lixeira
          </h1>
          <p className="text-sm text-muted-foreground">
            Itens excluídos que podem ser restaurados ou removidos
            permanentemente
          </p>
        </div>
        <EmptyTrashDialog organizationId={orgId} />
      </div>

      <TrashList organizationId={orgId} />
    </div>
  );
}
