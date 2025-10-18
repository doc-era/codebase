"use client";

import { useState } from "react";
import { FilePlus, FolderPlus, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useParams } from "next/navigation";
import { CreateFolderDialog } from "@/components/documents/CreateFolderDialog";
import { CreateDocumentDialog } from "@/components/documents/CreateDocumentDialog";

interface DashboardHeaderProps {
  overdueCount?: number;
}

export function DashboardHeader({ overdueCount = 0 }: DashboardHeaderProps) {
  const { orgId } = useParams();
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            Dashboard
            {overdueCount > 0 && (
              <Badge variant="destructive" className="flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {overdueCount}{" "}
                {overdueCount === 1 ? "data vencida" : "datas vencidas"}
              </Badge>
            )}
          </h1>
          <p className="text-muted-foreground">
            Visão geral do sistema de documentos
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
            <FolderPlus className="mr-2 h-4 w-4" />
            Nova Pasta
          </Button>
          <Button onClick={() => setCreateDocumentOpen(true)}>
            <FilePlus className="mr-2 h-4 w-4" />
            Novo Documento
          </Button>
        </div>
      </div>

      <CreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        organizationId={orgId as string}
        parentFolderId={undefined}
      />

      <CreateDocumentDialog
        open={createDocumentOpen}
        onOpenChange={setCreateDocumentOpen}
        organizationId={orgId as string}
        folderId={undefined}
      />
    </>
  );
}
