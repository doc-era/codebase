"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { MessageKey } from "@doc-era/i18n";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, FileText, RotateCcw, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import axios from "axios";
import {
  createUploadUrl,
  putToStorage,
  StorageUploadError,
  useInvalidateRequests,
  useSubmitRequest,
  type PortalRequest,
  type StorageUploadFailure,
} from "@/hooks/use-portal-requests";
import type { Translate } from "@/i18n/translate";
import { usePortalFormat } from "@/i18n/use-portal-format";
import { daysBetween } from "@/lib/dates";
import { getErrorMessage } from "@/lib/api";
import {
  UPLOAD_ACCEPT,
  UPLOAD_MAX_BYTES,
  UPLOAD_MAX_FILES,
  uploadMimeType,
  uploadTooLargeParams,
} from "@/lib/format";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  file: File;
  mimeType: string;
  status: "uploading" | "done" | "error";
  progress: number;
  key?: string;
  error?: string;
  /** The server refused these bytes: retrying cannot help, only removing. */
  final?: boolean;
};

const STORAGE_ERROR_KEYS: Record<StorageUploadFailure, MessageKey> = {
  expired: "portal.upload.storageExpired",
  failed: "portal.upload.storageFailed",
  network: "portal.upload.storageNetwork",
};

/** Deadline chip: the date-only `dueDate` is compared with today on the API's due-date calendar (São Paulo). */
function dueBadge(
  dueDate: string | null,
  today: string,
  t: Translate,
  formatDay: (date: string) => string,
) {
  if (!dueDate) return null;
  const day = dueDate.slice(0, 10);
  const days = daysBetween(today, day);
  const date = formatDay(day);
  const tone =
    days < 0 ? "bg-de-danger-soft text-de-danger" : days <= 3 ? "bg-de-warning-soft text-de-warning" : "bg-de-surface-sunken text-de-ink-muted";
  return { label: days < 0 ? t("portal.upload.dueOverdue", { date }) : t("portal.upload.due", { date }), tone };
}

/** A pending request: details, the dropzone with direct-to-storage uploads, and the submit button. */
export function RequestUpload({ request }: { request: PortalRequest }) {
  const t = useTranslations();
  const format = usePortalFormat();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const aborts = useRef(new Map<string, () => void>());
  const ctrls = useRef(new Map<string, AbortController>());
  const invalidate = useInvalidateRequests();
  const [announcement, setAnnouncement] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const submit = useSubmitRequest(request.id);
  const due = dueBadge(request.dueDate, format.today(), t, format.formatDay);

  // Cancel in-flight uploads when the card goes away.
  useEffect(() => {
    const running = aborts.current;
    const controllers = ctrls.current;
    return () => {
      controllers.forEach((c) => c.abort());
      running.forEach((abort) => abort());
    };
  }, []);

  function patch(id: string, change: Partial<Item>) {
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...change } : it)));
  }

  async function upload(item: Item) {
    ctrls.current.get(item.id)?.abort();
    const ctrl = new AbortController();
    ctrls.current.set(item.id, ctrl);
    patch(item.id, { status: "uploading", progress: 0, error: undefined, key: undefined, final: false });
    try {
      const target = await createUploadUrl(
        request.id,
        { filename: item.file.name, mimeType: item.mimeType, size: item.file.size },
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      const put = putToStorage(target, item.file, (progress) => patch(item.id, { progress }));
      aborts.current.set(item.id, put.abort);
      await put.promise;
      if (ctrl.signal.aborted) return;
      patch(item.id, { status: "done", progress: 100, key: target.key });
      setAnnouncement(t("portal.upload.fileReady", { filename: item.file.name }));
    } catch (error) {
      if (ctrl.signal.aborted || (error instanceof Error && error.message === "aborted")) return;
      const http = axios.isAxiosError(error) ? error.response?.status : undefined;
      const message =
        error instanceof StorageUploadError ? t(STORAGE_ERROR_KEYS[error.reason]) : getErrorMessage(error);
      patch(item.id, { status: "error", error: message, final: http === 400 });
      setAnnouncement(t("portal.upload.fileProblem", { filename: item.file.name, message }));
      if (http === 409) {
        toast.error(message);
        void invalidate();
      }
    } finally {
      if (ctrls.current.get(item.id) === ctrl) ctrls.current.delete(item.id);
      aborts.current.delete(item.id);
    }
  }

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list);
    const next: string[] = [];
    const accepted: Item[] = [];
    let room = UPLOAD_MAX_FILES - items.length;
    for (const file of incoming) {
      const mimeType = uploadMimeType(file);
      if (!mimeType) next.push(t("portal.upload.fileProblem", { filename: file.name, message: t("portal.upload.fileTypeNotAccepted") }));
      else if (file.size === 0) next.push(t("portal.upload.fileProblem", { filename: file.name, message: t("portal.upload.emptyFile") }));
      else if (file.size > UPLOAD_MAX_BYTES) next.push(t("portal.upload.fileProblem", { filename: file.name, message: t("portal.upload.tooLarge", uploadTooLargeParams(file.size)) }));
      else if (room <= 0) next.push(t("portal.upload.fileProblem", { filename: file.name, message: t("portal.upload.tooMany", { max: UPLOAD_MAX_FILES }) }));
      else {
        room -= 1;
        accepted.push({ id: crypto.randomUUID(), file, mimeType, status: "uploading", progress: 0 });
      }
    }
    setProblems(next);
    setSubmitError(null);
    if (accepted.length === 0) return;
    setItems((list) => [...list, ...accepted]);
    accepted.forEach((item) => void upload(item));
  }

  function remove(id: string) {
    ctrls.current.get(id)?.abort();
    ctrls.current.delete(id);
    aborts.current.get(id)?.();
    aborts.current.delete(id);
    setItems((list) => list.filter((it) => it.id !== id));
    setSubmitError(null);
  }

  const ready = items.length > 0 && items.every((it) => it.status === "done");
  const busy = items.some((it) => it.status === "uploading");

  function send() {
    setSubmitError(null);
    submit.mutate(
      items.map((it) => ({ key: it.key!, filename: it.file.name })),
      {
        onSuccess: () => toast.success(t("portal.upload.sent")),
        onError: (error) => {
          const message = getErrorMessage(error);
          setSubmitError(message);
          // The server message starts with "<file name>:" for a rejected file; the server deleted it, so it must be sent again.
          const culprit = items.find((it) => message.startsWith(`${it.file.name}:`));
          if (culprit) {
            patch(culprit.id, { status: "error", error: message.slice(culprit.file.name.length + 1).trim(), key: undefined, final: true });
            setAnnouncement(message);
          }
          if (axios.isAxiosError(error) && error.response?.status === 409) {
            toast.error(message);
            void invalidate();
          }
        },
      },
    );
  }

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="flex flex-col gap-4 rounded-de-lg border border-de-border bg-de-surface p-4 shadow-de-sm sm:p-5"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <h3 id={`${inputId}-title`} className="m-0 min-w-0 font-de-display text-base leading-6 font-semibold break-words">
            {request.title}
          </h3>
          {due && <span className={cn("rounded-de-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap", due.tone)}>{due.label}</span>}
        </div>
        {request.description && <p className="m-0 text-sm whitespace-pre-line text-de-ink-muted">{request.description}</p>}
      </div>

      {request.rejectionReason && (
        <div role="alert" className="flex gap-2.5 rounded-de-md bg-de-danger-soft px-3.5 py-3 text-sm text-de-ink">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-de-danger" aria-hidden="true" />
          <p className="m-0 min-w-0 break-words">
            <span className="font-semibold">{t("portal.upload.rejectedPrefix")} </span>
            {request.rejectionReason}
          </p>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-de-lg border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragging ? "border-de-brand-ink bg-de-brand-soft" : "border-de-border-strong bg-de-surface-sunken",
        )}
      >
        <UploadCloud className="size-6 text-de-brand-ink" aria-hidden="true" />
        <p className="m-0 text-sm font-medium">
          <span className="hidden sm:inline">{t("portal.upload.dropDesktop")}</span>
          <span className="sm:hidden">{t("portal.upload.dropMobile")}</span>
        </p>
        <p className="m-0 text-xs text-de-ink-subtle">{t("portal.upload.formats", { maxMb: UPLOAD_MAX_BYTES / (1024 * 1024), max: UPLOAD_MAX_FILES })}</p>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          multiple
          accept={UPLOAD_ACCEPT}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={submit.isPending}>
          {t("portal.upload.choose")}
        </Button>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="m-0 flex list-none flex-col gap-1 rounded-de-md bg-de-danger-soft px-3.5 py-3 text-sm text-de-ink">
          {problems.map((p, i) => (
            <li key={i} className="break-words">{p}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((it) => (
            <li key={it.id} className="flex flex-col gap-1.5 rounded-de-md border border-de-border px-3 py-2.5">
              <div className="flex items-center gap-3">
                <FileText className="size-4 shrink-0 text-de-ink-muted" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{it.file.name}</span>
                  <span className="text-xs text-de-ink-subtle">
                    {format.formatFileSize(it.file.size)}
                    {it.status === "uploading" && ` · ${t("portal.upload.uploadingPercent", { percent: it.progress })}`}
                    {it.status === "done" && ` · ${t("portal.upload.ready")}`}
                  </span>
                </span>
                {it.status === "done" && <CheckCircle2 className="size-4 shrink-0 text-de-success" aria-hidden="true" />}
                {it.status === "uploading" && <Spinner className="text-de-ink-subtle" aria-label={t("portal.upload.uploading")} />}
                {it.status === "error" && !it.final && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void upload(it)} disabled={submit.isPending}>
                    <RotateCcw />
                    {t("portal.upload.retry")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(it.id)}
                  disabled={submit.isPending}
                  aria-label={t("portal.upload.remove", { filename: it.file.name })}
                  className="size-11 sm:size-8"
                >
                  <X />
                </Button>
              </div>
              {it.status === "uploading" && (
                <div className="h-1.5 overflow-hidden rounded-full bg-de-surface-sunken" role="progressbar" aria-valuenow={it.progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("portal.upload.progressLabel", { filename: it.file.name })}>
                  <div className="h-full bg-de-brand transition-[width] duration-150" style={{ width: `${it.progress}%` }} />
                </div>
              )}
              {it.status === "error" && <p className="m-0 text-xs break-words text-de-danger">{it.error}</p>}
            </li>
          ))}
        </ul>
      )}

      {submitError && (
        <p role="alert" className="m-0 rounded-de-md bg-de-danger-soft px-3.5 py-3 text-sm break-words text-de-ink">
          {submitError}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="button" onClick={send} disabled={!ready || submit.isPending} className="w-full sm:w-auto">
          {submit.isPending && <Spinner />}
          {t("portal.upload.submit")}
        </Button>
      </div>
      <div aria-live="polite" className="sr-only">{announcement}</div>
      {busy && <p className="m-0 text-right text-xs text-de-ink-subtle">{t("portal.upload.wait")}</p>}
    </section>
  );
}
