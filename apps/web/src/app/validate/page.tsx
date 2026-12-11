"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { FileSearch, Hash, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/de";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { PublicCard, PublicShell, publicInputClass } from "@/components/public/PublicShell";
import { ValidationResult } from "@/components/validation/ValidationResult";
import { useValidateDocumentByHash } from "@/hooks/api/validation/use-validate-document-by-hash.mutation";
import { useValidateDocumentByFile } from "@/hooks/api/validation/use-validate-document-by-file.mutation";

const MAX_BYTES = 10 * 1024 * 1024;

const TABS: readonly (readonly ["file" | "hash", MessageKey, typeof Upload])[] = [
  ["file", "signing.validate.tabs.file", Upload],
  ["hash", "signing.validate.tabs.hash", Hash],
];

/** Public page: anyone can check whether a PDF was signed through Doc Era. */
export default function ValidatePage() {
  const t = useTranslations();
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
    if (f.type !== "application/pdf") return void toast.error(t("signing.validate.toast.pdfOnly"));
    if (f.size > MAX_BYTES) return void toast.error(t("signing.validate.toast.tooLarge"));
    setFile(f);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files?.[0] ?? null);
  };

  const reset = () => {
    byHash.reset();
    byFile.reset();
    setHash("");
    setFile(null);
  };

  return (
    <PublicShell label={t("signing.validate.shell")} actions={<PublicLanguageSwitcher />} width="wide">
      {result ? (
        <>
          <ValidationResult result={result} />
          <Button variant="secondary" className="self-center" onClick={reset}>
            {t("signing.validate.another")}
          </Button>
        </>
      ) : (
        <PublicCard
          icon={<FileSearch strokeWidth={1.75} />}
          title={t("signing.validate.card.title")}
          description={t("signing.validate.card.description")}
        >
          {failed && (
            <div role="alert" className="flex items-start gap-2.5 rounded-de-md bg-de-danger-soft px-3.5 py-3 text-[13px] text-de-danger">
              <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{t("signing.validate.notFound")}</span>
            </div>
          )}

          <div role="tablist" aria-label={t("signing.validate.tabsLabel")} className="flex gap-1 rounded-de-md bg-de-surface-sunken p-1">
            {TABS.map(([id, label, Icon]) => (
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
                {t(label)}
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
                <span className="font-medium">{file ? file.name : t("signing.validate.dropzone.prompt")}</span>
                <span className="text-xs text-de-ink-subtle">{t("signing.validate.dropzone.limit")}</span>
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
                {isLoading ? t("signing.validate.validating") : t("signing.validate.submit")}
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
                {t("signing.validate.hash.label")}
              </label>
              <p className="m-0 text-[13px] text-de-ink-muted">
                {t("signing.validate.hash.help")}
              </p>
              <input
                id="validate-hash"
                value={hash}
                onChange={(e) => setHash(e.target.value.replace(/\s/g, ""))}
                placeholder={t("signing.validate.hash.placeholder")}
                spellCheck={false}
                autoComplete="off"
                className={cn(publicInputClass, "font-de-mono text-[13px]")}
                disabled={isLoading}
              />
              <span className="text-xs text-de-ink-subtle tabular-nums">{hash.length}/64</span>
              <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" disabled={hash.length !== 64 || isLoading}>
                {isLoading ? t("signing.validate.validating") : t("signing.validate.submit")}
              </Button>
            </form>
          )}
        </PublicCard>
      )}
    </PublicShell>
  );
}
