"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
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

export default function DocumentTypesPage() {
  const params = useParams();
  const orgId = params.orgId as string;
  const [search, setSearch] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Tipos de Documento
        </h1>
        <p className="text-muted-foreground mt-2">
          Gerencie os tipos de documento da sua organização para melhor
          categorização.
        </p>
      </div>

      <Card>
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
              className="pl-8"
            />
          </div>

          <DocumentTypesList organizationId={orgId} search={search} />
        </CardContent>
      </Card>
    </div>
  );
}
