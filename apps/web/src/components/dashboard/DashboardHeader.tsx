"use client";

import { useState } from "react";
import { FilePlus, FolderPlus, AlertCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
      <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl @[600px]:text-3xl font-bold tracking-tight flex flex-col @[500px]:flex-row @[500px]:items-center gap-2 @[500px]:gap-3">
            Dashboard
            {overdueCount > 0 && (
              <Badge
                variant="destructive"
                className="flex items-center gap-1 w-fit"
              >
                <AlertCircle className="h-3 w-3" />
                <span className="hidden @[400px]:inline">
                  {overdueCount}{" "}
                  {overdueCount === 1 ? "data vencida" : "datas vencidas"}
                </span>
                <span className="@[400px]:hidden">{overdueCount}</span>
              </Badge>
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Visão geral do sistema de documentos
          </p>
        </div>

        {/* Botões responsivos */}
        <div className="flex flex-wrap gap-2">
          {/* Desktop: Ambos os botões visíveis */}
          <div className="hidden @[700px]:flex gap-2">
            <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
              <FolderPlus className="mr-2 h-4 w-4" />
              Nova Pasta
            </Button>
            <Button onClick={() => setCreateDocumentOpen(true)}>
              <FilePlus className="mr-2 h-4 w-4" />
              Novo Documento
            </Button>
          </div>

          {/* Mobile: Dropdown */}
          <div className="@[700px]:hidden w-full @[400px]:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Novo
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => setCreateFolderOpen(true)}>
                  <FolderPlus className="mr-2 h-4 w-4" />
                  Nova Pasta
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setCreateDocumentOpen(true)}>
                  <FilePlus className="mr-2 h-4 w-4" />
                  Novo Documento
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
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
