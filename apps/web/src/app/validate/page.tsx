"use client";

import { useCallback, useState } from "react";
import { FileSearch, Hash, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/de";
import { PublicCard, PublicShell, publicInputClass } from "@/components/public/PublicShell";
import { ValidationResult } from "@/components/validation/ValidationResult";
import { useValidateDocumentByHash } from "@/hooks/api/validation/use-validate-document-by-hash.mutation";
import { useValidateDocumentByFile } from "@/hooks/api/validation/use-validate-document-by-file.mutation";

const MAX_BYTES = 10 * 1024 * 1024;

/** Public page: anyone can check whether a PDF was signed through Doc Era. */
export default function ValidatePage() {
  const [mode, setMode] = useState<"file" | "hash">("file");
  const [hash, setHash] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const byHash = useValidateDocumentByHash();
  const byFile = useValidateDocumentByFile();
  const result = byHash.data || byFile.data;
  const isLoading = byHash.isPending || byFile.isPending;
  const failed = byHash.isError || byFile.isError;

  const pick = (f: File | null) => {
    if (!f) return;
    if (f.type !== "application/pdf") return void toast.error("Envie o arquivo em PDF.");
    if (f.size > MAX_BYTES) return void toast.error("O arquivo precisa ter até 10 MB.");
    setFile(f);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files?.[0] ?? null);
  }, []);

  const reset = () => {
    byHash.reset();
    byFile.reset();
    setHash("");
    setFile(null);
  };

  return (
    <PublicShell label="Validação de documento" width="wide">
      {result ? (
        <>
          <ValidationResult result={result} />
          <Button variant="secondary" className="self-center" onClick={reset}>
            Validar outro documento
          </Button>
        </>
      ) : (
        <PublicCard
          icon={<FileSearch strokeWidth={1.75} />}
          title="Validar um documento assinado"
          description="Confira se um PDF foi assinado pelo Doc Era e quem assinou. Você não precisa de conta."
        >
          {failed && (
            <div role="alert" className="flex items-start gap-2.5 rounded-de-md bg-de-danger-soft px-3.5 py-3 text-[13px] text-de-danger">
              <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Não encontramos este documento entre os assinados pelo Doc Era. Confira se é o arquivo assinado (não o
                original) ou se o código foi copiado inteiro.
              </span>
            </div>
          )}

          <div role="tablist" aria-label="Como validar" className="flex gap-1 rounded-de-md bg-de-surface-sunken p-1">
            {(
              [
                ["file", "Enviar o PDF", Upload],
                ["hash", "Digitar o código", Hash],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-de-sm py-2 text-[13px] font-medium",
                  mode === id ? "bg-de-surface text-de-ink shadow-de-sm" : "text-de-ink-muted hover:text-de-ink"
                )}
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {mode === "file" ? (
            <div className="flex flex-col gap-3">
              <label
                htmlFor="validate-file"
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-2 rounded-de-lg border-[1.5px] border-dashed px-6 py-10 text-center transition-colors",
                  dragging ? "border-de-brand bg-de-brand-soft" : "border-de-border-strong hover:bg-de-surface-hover"
                )}
              >
                <Upload className="size-6 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-medium">{file ? file.name : "Arraste o PDF assinado ou clique para escolher"}</span>
                <span className="text-xs text-de-ink-subtle">PDF de até 10 MB</span>
                <input
                  id="validate-file"
                  type="file"
                  accept="application/pdf"
                  className="sr-only"
                  onChange={(e) => pick(e.target.files?.[0] ?? null)}
                  disabled={isLoading}
                />
              </label>
              <Button variant="primary" size="lg" className="w-full" disabled={!file || isLoading} onClick={() => file && byFile.mutate(file)}>
                {isLoading ? "Validando…" : "Validar"}
              </Button>
            </div>
          ) : (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (hash.length === 64) byHash.mutate({ hash: hash.toLowerCase() });
              }}
            >
              <label htmlFor="validate-hash" className="font-medium">
                Código de verificação
              </label>
              <p className="m-0 text-[13px] text-de-ink-muted">
                Os 64 caracteres que aparecem como “Hash do Documento (SHA-256)” na página de assinaturas do PDF.
              </p>
              <input
                id="validate-hash"
                value={hash}
                onChange={(e) => setHash(e.target.value.replace(/\s/g, ""))}
                placeholder="ex.: 3f7a…"
                spellCheck={false}
                autoComplete="off"
                className={cn(publicInputClass, "font-de-mono text-[13px]")}
                disabled={isLoading}
              />
              <span className="text-xs text-de-ink-subtle tabular-nums">{hash.length}/64</span>
              <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" disabled={hash.length !== 64 || isLoading}>
                {isLoading ? "Validando…" : "Validar"}
              </Button>
            </form>
          )}
        </PublicCard>
      )}
    </PublicShell>
  );
}
