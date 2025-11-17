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
import { CreateFolderDialog } from "@/components/documents/folders";
import { CreateDocumentDialog } from "@/components/documents/documents";

interface DashboardHeaderProps {
  overdueCount?: number;
  orgId: string;
}

export function DashboardHeader({
  overdueCount = 0,
  orgId,
}: DashboardHeaderProps) {
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);

  return (
    <>
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight flex flex-col @[500px]:flex-row @[500px]:items-center gap-2 @[500px]:gap-3">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Dashboard
              </span>
              {overdueCount > 0 && (
                <Badge
                  variant="destructive"
                  className="flex items-center gap-1 w-fit shadow-sm"
                >
                  <AlertCircle className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden @[400px]:inline text-xs sm:text-sm">
                    {overdueCount}{" "}
                    {overdueCount === 1 ? "data vencida" : "datas vencidas"}
                  </span>
                  <span className="@[400px]:hidden">{overdueCount}</span>
                </Badge>
              )}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Visão geral do sistema de documentos
            </p>
          </div>

          {/* Botões responsivos */}
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {/* Desktop: Ambos os botões visíveis */}
            <div className="hidden @[700px]:flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => setCreateFolderOpen(true)}
                className="shadow-sm transition-all duration-200 hover:shadow-md"
              >
                <FolderPlus className="mr-2 h-4 w-4" />
                Nova Pasta
              </Button>
              <Button 
                onClick={() => setCreateDocumentOpen(true)}
                className="shadow-sm transition-all duration-200 hover:shadow-md"
              >
                <FilePlus className="mr-2 h-4 w-4" />
                Novo Documento
              </Button>
            </div>

            {/* Mobile: Dropdown */}
            <div className="@[700px]:hidden w-full @[400px]:w-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="w-full shadow-sm">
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
