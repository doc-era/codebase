"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { CheckCircle2, ChevronLeft, Download, FileText, PenLine } from "lucide-react";
import { toast } from "sonner";
import { BiometricStep } from "@/components/biometric-step";
import { SignaturePad } from "@/components/signature-pad";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { usePortalMe } from "@/hooks/use-portal-me";
import {
  downloadSignedCopy,
  fetchSignatureFileUrl,
  isExpired,
  uploadSignatureImage,
  useDeclineSignature,
  usePortalSignature,
  useSignDocument,
} from "@/hooks/use-portal-signatures";
import { getErrorMessage, isNotFound } from "@/lib/api";

// pdfjs touches browser APIs on import: load it only on the client.
const PdfViewer = dynamic(() => import("@/components/pdf-viewer").then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto h-[70vh] w-full max-w-[900px] rounded-[2px]" />,
});

function maskCpf(value: string) {
  const d = value.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-b border-de-border px-5 py-4 last:border-0">
      <h3 className="m-0 flex items-center gap-2.5 font-de-display text-[15px] leading-[22px] font-semibold">
        <span
          aria-hidden="true"
          className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${
            done ? "bg-de-success text-de-on-brand" : "bg-de-brand-soft text-de-brand-ink"
          }`}
        >
          {done ? <CheckCircle2 className="size-4" /> : n}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function DeclineDialog({
  open,
  onClose,
  signerId,
  onDeclined,
}: {
  open: boolean;
  onClose: () => void;
  signerId: string;
  onDeclined: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const decline = useDeclineSignature(signerId);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await decline.mutateAsync(reason.trim());
      onDeclined();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="decline-title"
      className="m-auto w-[min(92vw,440px)] rounded-de-lg border border-de-border bg-de-surface p-0 text-de-ink backdrop:bg-de-scrim"
    >
      <form onSubmit={submit} className="flex flex-col gap-4 p-5">
        <h2 id="decline-title" className="m-0 font-de-display text-lg leading-[26px] font-semibold">
          Recusar assinatura
        </h2>
        <p className="m-0 text-sm text-de-ink-muted">Conte ao escritório por que você não vai assinar este documento.</p>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Motivo
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={4}
            required
            className="rounded-de-md border border-de-border-strong bg-de-surface p-3 text-sm font-normal outline-none focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          />
        </label>
        {error && (
          <p role="alert" className="m-0 text-sm text-de-danger">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={decline.isPending}>
            Voltar
          </Button>
          <Button type="submit" variant="destructive" disabled={!reason.trim() || decline.isPending}>
            {decline.isPending && <Spinner className="size-4" />}
            Recusar documento
          </Button>
        </div>
      </form>
    </dialog>
  );
}

export default function SignaturePage({ params }: { params: Promise<{ signerId: string }> }) {
  const { signerId } = use(params);
  const { data: sig, error: sigError, refetch } = usePortalSignature(signerId);
  const { data: me } = usePortalMe();
  const sign = useSignDocument(signerId);

  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [verified, setVerified] = useState(false);
  const [png, setPng] = useState<Blob | null>(null);
  const [cpf, setCpf] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [done, setDone] = useState<null | "signed" | "declined">(null);
  // Reuses the stored image when a retry follows a failed sign.
  const uploaded = useRef<{ blob: Blob; id: string } | null>(null);

  const status = sig?.status;
  // Reload the file when the status flips: the signed copy replaces the original.
  useEffect(() => {
    if (!status) return;
    let active = true;
    setViewUrl(null);
    setFailed(false);
    fetchSignatureFileUrl(signerId)
      .then((url) => active && setViewUrl(url))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [signerId, status]);

  const onPdfError = useCallback(() => setFailed(true), []);
  const onPdfLoaded = useCallback((n: number) => setPageCount(n), []);
  const onVerified = useCallback(() => {
    setVerified(true);
    void refetch();
  }, [refetch]);

  const isVerified = verified || Boolean(sig?.biometricVerified);
  const cpfDigits = cpf.replace(/\D/g, "");
  const cpfLabel = me?.representativeName ? "CPF do representante legal" : "CPF";
  const canSubmit = isVerified && !!png && cpfDigits.length === 11 && consent && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!png || !canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      let imageId = uploaded.current?.blob === png ? uploaded.current.id : undefined;
      if (!imageId) {
        imageId = await uploadSignatureImage(signerId, png);
        uploaded.current = { blob: png, id: imageId };
      }
      const res = await sign.mutateAsync({ cpf: cpfDigits, signatureImageId: imageId });
      setDone("signed");
      toast.success(res.requestCompleted ? "Documento assinado por todos." : "Documento assinado.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function downloadSigned() {
    try {
      await downloadSignedCopy(signerId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  // After a decline the signer is hidden, so the detail query 404s: the declined panel wins.
  const notFound = isNotFound(sigError) && done !== "declined";
  const loadFailed = !!sigError && !isNotFound(sigError);
  const alreadySigned = status === "signed" || done === "signed";
  const expired = !!sig && sig.status === "pending" && isExpired(sig.expiresAt);
  const blocked = !!sig && sig.status === "pending" && !sig.canSignNow && !expired;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Você está em">
        <Link
          href="/assinaturas"
          className="inline-flex items-center gap-1 rounded-de-xs text-[13px] text-de-ink-muted hover:text-de-brand-ink hover:underline"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          Assinaturas
        </Link>
      </nav>

      {notFound ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <FileText className="size-5" />
          </span>
          <h1 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">Assinatura não encontrada</h1>
          <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
            Ela pode ter sido cancelada ou já ter sido concluída. Fale com o escritório se precisar.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/assinaturas">Ver assinaturas</Link>
          </Button>
        </div>
      ) : loadFailed ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          Não foi possível carregar esta assinatura. Recarregue a página para tentar de novo.
        </p>
      ) : (
        <>
          <div className="flex min-w-0 flex-col gap-1">
            {sig ? (
              <h1 className="m-0 font-de-display text-xl leading-7 font-semibold tracking-[-0.005em] break-words sm:text-2xl sm:leading-8">
                {sig.documentName}
              </h1>
            ) : (
              <Skeleton className="h-8 w-72" />
            )}
            {sig && (
              <span className="text-[13px] text-de-ink-muted">
                {sig.requestedBy ? `Enviado por ${sig.requestedBy}` : `Enviado por ${me?.organizationName ?? "o escritório"}`}
                {sig.expiresAt && <> · Prazo {new Date(sig.expiresAt).toLocaleDateString("pt-BR")}</>}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-start gap-6">
            <section
              aria-label="Visualização do documento"
              className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-de-lg border border-de-border bg-de-surface"
            >
              <div className="flex items-center justify-between gap-3 border-b border-de-border px-4 py-2.5">
                <span className="font-de-mono text-[13px] text-de-ink-muted">
                  {pageCount ? `${pageCount} ${pageCount === 1 ? "página" : "páginas"}` : "Carregando…"}
                </span>
              </div>
              <div className="bg-de-surface-sunken p-3 sm:p-8">
                {failed ? (
                  <p className="m-0 py-12 text-center text-sm text-de-ink-muted">Não foi possível exibir o documento.</p>
                ) : viewUrl ? (
                  <PdfViewer url={viewUrl} onError={onPdfError} onLoaded={onPdfLoaded} />
                ) : (
                  <Skeleton className="mx-auto h-[70vh] w-full max-w-[900px] rounded-[2px]" />
                )}
              </div>
            </section>

            <aside className="min-w-0 flex-[1_1_340px] overflow-hidden rounded-de-lg border border-de-border bg-de-surface">
              <div className="border-b border-de-border px-5 py-4">
                <h2 className="m-0 font-de-display text-lg leading-[26px] font-semibold">
                  {alreadySigned ? "Assinatura concluída" : done === "declined" ? "Assinatura recusada" : "Assinar documento"}
                </h2>
              </div>

              {done === "declined" ? (
                <div className="flex flex-col gap-3 px-5 py-4" aria-live="polite">
                  <p className="m-0 text-sm text-de-ink-muted">Você recusou este documento. O escritório foi avisado.</p>
                  <Button asChild variant="outline" className="w-full sm:w-fit">
                    <Link href="/assinaturas">Voltar às assinaturas</Link>
                  </Button>
                </div>
              ) : !sig ? (
                <div className="space-y-3 px-5 py-4">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : alreadySigned ? (
                <div className="flex flex-col gap-3 px-5 py-4" aria-live="polite">
                  <p className="m-0 flex items-center gap-2 text-sm text-de-success">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    Você assinou este documento{sig.signedAt ? ` em ${new Date(sig.signedAt).toLocaleDateString("pt-BR")}` : ""}.
                  </p>
                  {sig.signedCopyAvailable ? (
                    <Button onClick={downloadSigned} className="w-full sm:w-fit">
                      <Download />
                      Baixar assinado
                    </Button>
                  ) : (
                    <p className="m-0 text-sm text-de-ink-muted">
                      {sig.requestCompleted
                        ? "Gerando o documento assinado. Ele estará disponível em instantes."
                        : "Aguardando os demais signatários. O documento assinado fica disponível quando todos assinarem."}
                    </p>
                  )}
                  <Button asChild variant="outline" className="w-full sm:w-fit">
                    <Link href="/assinaturas">Voltar às assinaturas</Link>
                  </Button>
                </div>
              ) : expired ? (
                <p className="m-0 px-5 py-4 text-sm text-de-ink-muted">
                  Prazo expirado. Este documento não pode mais ser assinado. Fale com o escritório para pedir um novo envio.
                </p>
              ) : blocked ? (
                <p className="m-0 px-5 py-4 text-sm text-de-ink-muted">
                  Ainda não é a sua vez de assinar. Você poderá assinar quando os signatários anteriores terminarem.
                </p>
              ) : (
                <form onSubmit={submit} noValidate>
                  <Step n={1} title="Verificação de identidade" done={isVerified}>
                    <BiometricStep signerId={signerId} verified={isVerified} onVerified={onVerified} />
                  </Step>
                  <Step n={2} title="Sua assinatura" done={!!png}>
                    <SignaturePad
                      defaultName={me?.representativeName || me?.customerName || ""}
                      onChange={setPng}
                      disabled={busy}
                    />
                  </Step>
                  <Step n={3} title="Confirme seu CPF" done={cpfDigits.length === 11}>
                    <label className="flex flex-col gap-1.5 text-sm font-medium">
                      {cpfLabel}
                      <Input
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="000.000.000-00"
                        value={cpf}
                        onChange={(e) => setCpf(maskCpf(e.target.value))}
                        disabled={busy}
                      />
                    </label>
                    <label className="flex items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        disabled={busy}
                        className="mt-0.5 size-4 shrink-0 accent-[var(--color-de-brand)]"
                      />
                      Li o documento e concordo em assiná-lo eletronicamente.
                    </label>
                    <div aria-live="polite">
                      {error && (
                        <p role="alert" className="m-0 rounded-de-md bg-de-danger-soft px-3 py-2 text-sm text-de-ink">
                          {error}
                        </p>
                      )}
                    </div>
                    <Button type="submit" disabled={!canSubmit} className="w-full">
                      {busy ? <Spinner className="size-4" /> : <PenLine />}
                      Assinar documento
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setDeclineOpen(true)} disabled={busy} className="w-full">
                      Recusar
                    </Button>
                  </Step>
                </form>
              )}
            </aside>
          </div>
        </>
      )}

      <DeclineDialog
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        signerId={signerId}
        onDeclined={() => {
          setDeclineOpen(false);
          setDone("declined");
          toast.success("Assinatura recusada.");
        }}
      />
    </div>
  );
}
