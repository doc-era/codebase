"use client";

import { User, Mail, Phone, FileText, Calendar } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

interface CustomerBasicInfoSectionProps extends BaseSectionProps {
  isEditing: boolean;
  formData: {
    email: string | null | undefined;
    phone: string | null | undefined;
    document: string | null | undefined;
  };
  onFormDataChange: (data: {
    email?: string | null;
    phone?: string | null;
    document?: string | null;
  }) => void;
}

export function CustomerBasicInfoSection({
  customer,
  orgId: _orgId,
  isEditing,
  formData,
  onFormDataChange,
}: CustomerBasicInfoSectionProps) {
  return (
    <CollapsibleCard
      id="customer-basic-info"
      header={
        <CardTitle className="text-base flex items-center gap-2">
          <User className="h-4 w-4" />
          Informações Básicas
        </CardTitle>
      }
    >
      <div className="space-y-5">
        {/* Email */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Mail className="h-4 w-4 text-muted-foreground" />
            Email
          </Label>
          {isEditing ? (
            <Input
              type="email"
              value={formData.email || ""}
              onChange={(e) =>
                onFormDataChange({ email: e.target.value || null })
              }
              placeholder="email@exemplo.com"
              className="max-w-md"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {customer.email || (
                <span className="text-muted-foreground/50">—</span>
              )}
            </p>
          )}
        </div>

        {/* Phone */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Phone className="h-4 w-4 text-muted-foreground" />
            Telefone
          </Label>
          {isEditing ? (
            <Input
              type="tel"
              value={formData.phone || ""}
              onChange={(e) =>
                onFormDataChange({ phone: e.target.value || null })
              }
              placeholder="(00) 00000-0000"
              className="max-w-md"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {customer.phone || (
                <span className="text-muted-foreground/50">—</span>
              )}
            </p>
          )}
        </div>

        {/* Document */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <FileText className="h-4 w-4 text-muted-foreground" />
            Documento (CPF/CNPJ)
          </Label>
          {isEditing ? (
            <Input
              value={formData.document || ""}
              onChange={(e) =>
                onFormDataChange({ document: e.target.value || null })
              }
              placeholder="000.000.000-00"
              className="max-w-md"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {customer.document || (
                <span className="text-muted-foreground/50">—</span>
              )}
            </p>
          )}
        </div>

        {/* Read-only info */}
        <div className="pt-5 border-t space-y-4">
          <div className="space-y-1">
            <span className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4" />
              Criado em
            </span>
            <p className="text-sm text-foreground mt-1">
              {formatDistanceToNow(new Date(customer.createdAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-sm font-medium text-muted-foreground">Atualizado em</span>
            <p className="text-sm text-foreground">
              {formatDistanceToNow(new Date(customer.updatedAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
        </div>
      </div>
    </CollapsibleCard>
  );
}

