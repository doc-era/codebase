"use client";

import Link from "next/link";
import { Clock, Download, PenLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalMe } from "@/hooks/use-portal-me";
import { downloadSignedCopy, isExpired, usePortalSignatures, type PortalSignature } from "@/hooks/use-portal-signatures";
import { getErrorMessage } from "@/lib/api";

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "";
}

function expiryLabel(expiresAt: string | null) {
  if (!expiresAt) return null;
  return isExpired(expiresAt) ? `Expirou em ${formatDate(expiresAt)}` : `Prazo ${formatDate(expiresAt)}`;
}

async function downloadSigned(signerId: string) {
  try {
    await downloadSignedCopy(signerId);
  } catch (error) {
    toast.error(getErrorMessage(error));
  }
}

function PendingCard({ item }: { item: PortalSignature }) {
  const expiry = expiryLabel(item.expiresAt);
  return (
    <article className="flex flex-col gap-3 rounded-de-lg border border-de-border bg-de-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold break-words">{item.documentName}</h3>
        <p className="m-0 text-[13px] text-de-ink-muted">
          {item.requestedBy ? `Enviado por ${item.requestedBy} em ` : "Enviado em "}
          {formatDate(item.createdAt)}
          {expiry && <> · {expiry}</>}
        </p>
        {item.message && <p className="m-0 text-sm text-de-ink">{item.message}</p>}
      </div>
      {item.canSignNow ? (
        <Button asChild className="w-full sm:w-auto">
          <Link href={`/assinaturas/${item.signerId}`}>
            <PenLine />
            Assinar
          </Link>
        </Button>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-de-sm bg-de-warning-soft px-2.5 py-1 text-xs font-medium text-de-warning">
          <Clock className="size-3.5" aria-hidden="true" />
          {isExpired(item.expiresAt) ? "Prazo expirado" : "Aguardando outros signatários"}
        </span>
      )}
    </article>
  );
}

export default function SignaturesPage() {
  const { data, isLoading, isError } = usePortalSignatures();
  const { data: me } = usePortalMe();
  const firm = me?.organizationName ?? "o escritório";
  const pending = data?.filter((s) => s.status === "pending") ?? [];
  const signed = data?.filter((s) => s.status === "signed") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em]">Assinaturas</h1>
        <p className="m-0 text-sm text-de-ink-muted">Documentos que {firm} pediu para você assinar.</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-de-lg" />
          <Skeleton className="h-24 w-full rounded-de-lg" />
        </div>
      ) : isError ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          Não foi possível carregar as assinaturas. Recarregue a página para tentar de novo.
        </p>
      ) : (
        <>
          <section aria-labelledby="aguardando" className="flex flex-col gap-3">
            <h2 id="aguardando" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
              Aguardando você
            </h2>
            {pending.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-10 text-center">
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
                  <PenLine className="size-5" />
                </span>
                <p className="m-0 text-sm text-de-ink-muted">Nenhuma assinatura pendente.</p>
              </div>
            ) : (
              pending.map((item) => <PendingCard key={item.signerId} item={item} />)
            )}
          </section>

          {signed.length > 0 && (
            <section aria-labelledby="assinados" className="flex flex-col gap-3">
              <h2 id="assinados" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
                Assinados
              </h2>
              <ul className="m-0 flex list-none flex-col overflow-hidden rounded-de-lg border border-de-border bg-de-surface p-0">
                {signed.map((item) => (
                  <li
                    key={item.signerId}
                    className="flex flex-col gap-2 border-b border-de-border px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium break-words">{item.documentName}</span>
                      <span className="text-xs text-de-ink-subtle">Assinado em {formatDate(item.signedAt)}</span>
                    </span>
                    {item.signedCopyAvailable ? (
                      <Button variant="outline" size="sm" onClick={() => downloadSigned(item.signerId)} className="w-full sm:w-auto">
                        <Download />
                        Baixar assinado
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-de-ink-muted">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {item.requestCompleted ? "Gerando documento assinado" : "Aguardando os demais signatários"}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
