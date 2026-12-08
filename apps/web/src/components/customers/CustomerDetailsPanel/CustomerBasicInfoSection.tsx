"use client";

import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Panel, PanelHeader } from "@/components/de";
import { inputClass } from "../ui";
import { BaseSectionProps } from "./types";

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
  isEditing,
  formData,
  onFormDataChange,
}: CustomerBasicInfoSectionProps) {

  const fields = [
    { key: "email" as const, label: "E-mail", type: "email", placeholder: "email@exemplo.com" },
    { key: "phone" as const, label: "Telefone", type: "tel", placeholder: "(00) 00000-0000" },
    { key: "document" as const, label: "Documento", type: "text", placeholder: "CPF ou CNPJ" },
  ];

  return (
    <Panel aria-label="Contato">
      <PanelHeader title="Contato" size="sm" />
      <dl className="m-0 grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 px-5 py-4 text-[13px]">
        {fields.map((field) => (
          <div key={field.key} className="contents">
            <dt className="text-de-ink-muted">
              <label htmlFor={`customer-${field.key}`}>{field.label}</label>
            </dt>
            <dd className="m-0 min-w-0 break-words">
              {isEditing ? (
                <input
                  id={`customer-${field.key}`}
                  type={field.type}
                  value={formData[field.key] || ""}
                  onChange={(e) => onFormDataChange({ [field.key]: e.target.value || null })}
                  placeholder={field.placeholder}
                  className={`${inputClass} h-8 text-[13px]`}
                />
              ) : (
                customer[field.key] || <span className="text-de-ink-subtle">—</span>
              )}
            </dd>
          </div>
        ))}
        <dt className="text-de-ink-muted">Atualizado</dt>
        <dd className="m-0">{formatDistanceToNow(new Date(customer.updatedAt), { addSuffix: true, locale: ptBR })}</dd>
      </dl>
    </Panel>
  );
}
