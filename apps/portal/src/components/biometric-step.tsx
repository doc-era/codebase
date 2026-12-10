"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, ExternalLink, ScanFace } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  fetchBiometricStatus,
  startBiometric,
  type BiometricStatus,
} from "@/hooks/use-portal-signatures";
import { getErrorMessage } from "@/lib/api";

const POLL_MS = 3000;

function isPhone() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse) and (max-width: 820px)").matches
  );
}

/**
 * Step 1: identity check (selfie + document) done on the web app's
 * biometric page. Polls the portal while the tab is visible until the
 * verification is attached to the signer.
 */
export function BiometricStep({
  signerId,
  verified,
  onVerified,
}: {
  signerId: string;
  verified: boolean;
  onVerified: () => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [status, setStatus] = useState<BiometricStatus>("none");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [unlinked, setUnlinked] = useState(false);
  const misses = useRef(0);
  const [phone, setPhone] = useState(false);
  const doneRef = useRef(onVerified);
  doneRef.current = onVerified;

  useEffect(() => setPhone(isPhone()), []);

  const waiting = !verified && (link !== null || status === "pending");

  const check = useCallback(async () => {
    try {
      const res = await fetchBiometricStatus(signerId);
      setStatus(res.status);
      if (res.attached) doneRef.current();
      // Completed but not attached: one more look, then stop and say so.
      if (res.status === "completed" && !res.attached) {
        misses.current += 1;
        if (misses.current >= 2) setUnlinked(true);
      } else {
        misses.current = 0;
      }
      return res;
    } catch {
      // Transient: the next tick tries again
      return null;
    }
  }, [signerId]);

  // One look on mount: the user may be back from the verification page.
  useEffect(() => {
    if (!verified) void check();
  }, [verified, check]);

  useEffect(() => {
    if (!waiting || unlinked || status === "failed" || status === "expired")
      return;
    const tick = () => {
      if (document.visibilityState === "visible") void check();
    };
    const id = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [waiting, status, unlinked, check]);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const { url, qrCodeDataUrl } = await startBiometric(signerId);
      misses.current = 0;
      setUnlinked(false);
      setQr(qrCodeDataUrl);
      setLink(url);
      setStatus("pending");
      if (!isPhone()) window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setStarting(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado");
    } catch {
      toast.error(
        "Não foi possível copiar. Selecione o link e copie manualmente.",
      );
    }
  }

  if (verified) {
    return (
      <p className="m-0 flex items-center gap-2 text-sm text-de-success">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
        Identidade verificada.
      </p>
    );
  }

  const retry = status === "failed" || status === "expired" || unlinked;

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-de-ink-muted">
        Para assinar, confirmamos quem você é com uma selfie e a foto de um
        documento com foto.
      </p>

      {retry && (
        <p
          role="alert"
          className="m-0 rounded-de-md bg-de-danger-soft px-3 py-2 text-sm text-de-ink"
        >
          {unlinked
            ? "Verificação concluída, mas não foi possível vinculá-la. Tente novamente."
            : status === "expired"
              ? "O link de verificação expirou. Comece de novo para receber um novo link."
              : "Não foi possível confirmar sua identidade. Tente novamente com boa iluminação e o documento inteiro na foto."}
        </p>
      )}

      {waiting && !retry && (
        <div
          className="flex flex-col gap-2 rounded-de-md bg-de-surface-sunken px-3 py-3 text-sm"
          aria-live="polite"
        >
          <span className="flex items-center gap-2 text-de-ink">
            <Spinner className="size-4" />
            Aguardando a verificação…
          </span>
          {link ? (
            <>
              {!phone && qr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="QR code para a verificação de identidade"
                  width={200}
                  height={200}
                  className="rounded-de-md border border-de-border bg-white"
                />
              )}
              <span className="text-de-ink-muted">
                {phone
                  ? "Abra o link abaixo para fazer a verificação."
                  : "Escaneie com o celular ou abra o link abaixo."}
              </span>
              <a
                href={link}
                {...(phone
                  ? {}
                  : { target: "_blank", rel: "noopener noreferrer" })}
                className="inline-flex items-center gap-1.5 font-medium break-all text-de-brand-ink underline"
              >
                <ExternalLink
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {link}
              </a>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copy}
                className="w-fit"
              >
                <Copy />
                Copiar link
              </Button>
            </>
          ) : (
            <span className="text-de-ink-muted">
              Uma verificação foi iniciada. Se fechou a página, comece de novo.
            </span>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-de-danger">
          {error}
        </p>
      )}

      <Button
        type="button"
        variant={waiting && !retry ? "outline" : "default"}
        onClick={start}
        disabled={starting}
        className="w-full sm:w-fit"
      >
        {starting ? <Spinner className="size-4" /> : <ScanFace />}
        {retry
          ? "Tentar novamente"
          : waiting
            ? "Gerar novo link"
            : "Verificar identidade"}
      </Button>
    </div>
  );
}
