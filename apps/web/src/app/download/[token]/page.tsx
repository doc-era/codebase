"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Download, FileCheck2, KeyRound, Mail, XCircle } from "lucide-react";
import { Button } from "@/components/de";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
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
  const t = useTranslations();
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
    <PublicShell label={t("signing.download.shell")} actions={<PublicLanguageSwitcher />}>
      {isLoading ? (
        <SignatureLoadingState message={t("signing.link.checking")} />
      ) : error || !info ? (
        <PublicCard
          tone="danger"
          icon={<XCircle strokeWidth={1.75} />}
          title={t("signing.download.invalid.title")}
          description={t("signing.download.invalid.description")}
        />
      ) : step === "info" ? (
        <PublicCard
          icon={<FileCheck2 strokeWidth={1.75} />}
          title={t("signing.download.ready.title")}
          description={t("signing.download.ready.description")}
        >
          <FactList
            items={[
              { label: t("signing.download.ready.document"), value: info.documentName },
              { label: t("signing.download.ready.organization"), value: info.organizationName },
              { label: t("signing.download.ready.codeGoesTo"), value: <span className="break-all">{info.signerEmail}</span> },
            ]}
          />
          <Button variant="primary" size="lg" className="w-full" onClick={sendCode} disabled={requestCode.isPending}>
            <Mail strokeWidth={1.75} aria-hidden="true" />
            {requestCode.isPending ? t("signing.download.ready.sending") : t("signing.download.ready.send")}
          </Button>
        </PublicCard>
      ) : step === "verify-code" ? (
        <PublicCard
          icon={<KeyRound strokeWidth={1.75} />}
          title={t("signing.download.code.title")}
          description={t.rich("signing.download.code.description", {
            email: info.signerEmail,
            strong: (chunks) => <strong className="text-de-ink">{chunks}</strong>,
          })}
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
              {verifyCode.isPending ? t("signing.download.code.checking") : t("signing.download.code.submit")}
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
              {t("signing.download.code.back")}
            </Button>
            <Button variant="ghost" size="sm" onClick={sendCode} disabled={requestCode.isPending}>
              {t("signing.download.code.resend")}
            </Button>
          </div>
          <p className="m-0 text-xs text-de-ink-subtle">{t("signing.download.code.spamHint")}</p>
        </PublicCard>
      ) : step === "downloading" ? (
        <SignatureLoadingState message={t("signing.download.preparing")} />
      ) : (
        <PublicCard
          tone="success"
          icon={<CheckCircle2 strokeWidth={1.75} />}
          title={t("signing.download.started.title")}
          description={
            file
              ? t.rich("signing.download.started.description", {
                  fileName: file.name,
                  strong: (chunks) => <strong className="break-words text-de-ink">{chunks}</strong>,
                })
              : null
          }
        >
          {file && (
            <Button variant="secondary" className="w-full" onClick={() => startDownload(file.url, file.name)}>
              <Download strokeWidth={1.75} aria-hidden="true" />
              {t("signing.download.started.retry")}
            </Button>
          )}
          <p className="m-0 text-xs text-de-ink-subtle">
            {t("signing.download.started.note")}
          </p>
        </PublicCard>
      )}
    </PublicShell>
  );
}
