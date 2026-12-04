"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Download, FileCheck2, KeyRound, Mail, XCircle } from "lucide-react";
import { Button } from "@/components/de";
import { CodeInput } from "@/components/ui/CodeInput";
import { FactList, PublicCard, PublicShell } from "@/components/public/PublicShell";
import { SignatureLoadingState } from "@/components/external-signature";
import { useDownloadInfo } from "@/hooks/api/signatures/external/use-download-info.query";
import { useRequestDownloadCode } from "@/hooks/api/signatures/external/use-request-download-code.mutation";
import { useVerifyDownloadCode } from "@/hooks/api/signatures/external/use-verify-download-code.mutation";
import { useGenerateDownloadUrl } from "@/hooks/api/signatures/external/use-generate-download-url.mutation";

type Step = "info" | "verify-code" | "downloading" | "success";

function startDownload(url: string, fileName: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Signed-document download for external signers (link sent by email when everyone has signed). */
export default function DownloadPage() {
  const params = useParams();
  const token = params.token as string;

  const [step, setStep] = useState<Step>("info");
  const [code, setCode] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);

  const { data: info, isLoading, error } = useDownloadInfo(token);

  const requestCode = useRequestDownloadCode({ onSuccess: () => setStep("verify-code") });
  const verifyCode = useVerifyDownloadCode({
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      setStep("downloading");
    },
  });
  const generateUrl = useGenerateDownloadUrl({
    onSuccess: (data) => {
      setFile({ url: data.downloadUrl, name: data.fileName });
      startDownload(data.downloadUrl, data.fileName);
      setStep("success");
    },
    // The hook already shows the error; go back so a new code can be requested.
    onError: () => {
      setCode("");
      setStep("info");
    },
  });

  useEffect(() => {
    if (sessionToken && step === "downloading") generateUrl.mutate({ sessionToken });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken, step]);

  const sendCode = () => info?.signerEmail && requestCode.mutate({ token, email: info.signerEmail });

  return (
    <PublicShell label="Download de documento assinado">
      {isLoading ? (
        <SignatureLoadingState message="Conferindo o link…" />
      ) : error || !info ? (
        <PublicCard
          tone="danger"
          icon={<XCircle strokeWidth={1.75} />}
          title="Este link não é válido"
          description="O documento ainda não foi assinado por todos, ou o link está incompleto. Fale com quem enviou o documento para receber um novo link."
        />
      ) : step === "info" ? (
        <PublicCard
          icon={<FileCheck2 strokeWidth={1.75} />}
          title="O documento assinado está pronto"
          description="Todas as pessoas assinaram. Para baixar, confirme que é você com um código enviado por e-mail."
        >
          <FactList
            items={[
              { label: "Documento", value: info.documentName },
              { label: "Organização", value: info.organizationName },
              { label: "Código vai para", value: <span className="break-all">{info.signerEmail}</span> },
            ]}
          />
          <Button variant="primary" size="lg" className="w-full" onClick={sendCode} disabled={requestCode.isPending}>
            <Mail strokeWidth={1.75} aria-hidden="true" />
            {requestCode.isPending ? "Enviando código…" : "Enviar código"}
          </Button>
        </PublicCard>
      ) : step === "verify-code" ? (
        <PublicCard
          icon={<KeyRound strokeWidth={1.75} />}
          title="Digite o código"
          description={
            <>
              Enviamos um código de 6 dígitos para <strong className="text-de-ink">{info.signerEmail}</strong>. Ele vale
              por 10 minutos.
            </>
          }
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === 6) verifyCode.mutate({ token, code });
            }}
          >
            <CodeInput length={6} value={code} onChange={setCode} disabled={verifyCode.isPending} />
            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={code.length !== 6 || verifyCode.isPending}>
              {verifyCode.isPending ? "Conferindo…" : "Baixar documento"}
            </Button>
          </form>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStep("info");
                setCode("");
              }}
              disabled={verifyCode.isPending}
            >
              Voltar
            </Button>
            <Button variant="ghost" size="sm" onClick={sendCode} disabled={requestCode.isPending}>
              Enviar outro código
            </Button>
          </div>
          <p className="m-0 text-xs text-de-ink-subtle">Confira a caixa de spam. Não compartilhe este código.</p>
        </PublicCard>
      ) : step === "downloading" ? (
        <SignatureLoadingState message="Preparando o arquivo…" />
      ) : (
        <PublicCard
          tone="success"
          icon={<CheckCircle2 strokeWidth={1.75} />}
          title="Download iniciado"
          description={
            file ? (
              <>
                O arquivo <strong className="break-words text-de-ink">{file.name}</strong> deve começar a baixar sozinho.
              </>
            ) : null
          }
        >
          {file && (
            <Button variant="secondary" className="w-full" onClick={() => startDownload(file.url, file.name)}>
              <Download strokeWidth={1.75} aria-hidden="true" />
              Não começou? Baixar de novo
            </Button>
          )}
          <p className="m-0 text-xs text-de-ink-subtle">
            Precisa baixar outra vez mais tarde? Abra o link do e-mail de novo e peça um novo código.
          </p>
        </PublicCard>
      )}
    </PublicShell>
  );
}
