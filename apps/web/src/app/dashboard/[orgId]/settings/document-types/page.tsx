"use client";

import { use, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { CreateDocumentTypeDialog } from "@/components/documents/document-types/CreateDocumentTypeDialog";
import { DocumentTypesList } from "@/components/documents/document-types/DocumentTypesList";
import { OrganizationPermissionGuard } from "../../../../../components/guards/OrganizationPermissionGuard";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function DocumentTypesPage({ params }: Props) {
  const { orgId } = use(params);
  const [search, setSearch] = useState("");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative space-y-1 sm:space-y-2">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Tipos de Documento
            </span>
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Gerencie os tipos de documento da sua organização para melhor categorização
          </p>
        </div>
      </div>

      <Card variant="elevated">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Tipos de Documento</CardTitle>
              <CardDescription>
                Crie e gerencie tipos personalizados para organizar seus
                documentos.
              </CardDescription>
            </div>
            <OrganizationPermissionGuard permission="document-types.create">
              <CreateDocumentTypeDialog organizationId={orgId} />
            </OrganizationPermissionGuard>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Pesquisar tipos de documento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 transition-all duration-200"
            />
          </div>

          <DocumentTypesList organizationId={orgId} search={search} />
        </CardContent>
      </Card>
    </div>
  );
}
