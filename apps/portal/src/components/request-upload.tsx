"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, RotateCcw, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import axios from "axios";
import { createUploadUrl, putToStorage, useInvalidateRequests, useSubmitRequest, type PortalRequest } from "@/hooks/use-portal-requests";
import { getErrorMessage } from "@/lib/api";
import {
  formatFileSize,
  UPLOAD_ACCEPT,
  UPLOAD_MAX_BYTES,
  UPLOAD_MAX_FILES,
  uploadMimeType,
  uploadSizeMessage,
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

function dueBadge(dueDate: string | null) {
  if (!dueDate) return null;
  const [y, m, d] = dueDate.slice(0, 10).split("-").map(Number);
  const due = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  const label = `Prazo ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  const tone =
    days < 0 ? "bg-de-danger-soft text-de-danger" : days <= 3 ? "bg-de-warning-soft text-de-warning" : "bg-de-surface-sunken text-de-ink-muted";
  return { label: days < 0 ? `${label} (vencido)` : label, tone };
}

/** A pending request: details, the dropzone with direct-to-storage uploads, and the submit button. */
export function RequestUpload({ request }: { request: PortalRequest }) {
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
  const due = dueBadge(request.dueDate);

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
      setAnnouncement(`${item.file.name} pronto`);
    } catch (error) {
      if (ctrl.signal.aborted || (error instanceof Error && error.message === "aborted")) return;
      const http = axios.isAxiosError(error) ? error.response?.status : undefined;
      const message = axios.isAxiosError(error) ? getErrorMessage(error) : error instanceof Error ? error.message : getErrorMessage(error);
      patch(item.id, { status: "error", error: message, final: http === 400 });
      setAnnouncement(`${item.file.name}: ${message}`);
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
      if (!mimeType) next.push(`${file.name}: Tipo de arquivo não aceito`);
      else if (file.size === 0) next.push(`${file.name}: O arquivo está vazio`);
      else if (file.size > UPLOAD_MAX_BYTES) next.push(`${file.name}: ${uploadSizeMessage(file.size)}`);
      else if (room <= 0) next.push(`${file.name}: Envie no máximo ${UPLOAD_MAX_FILES} arquivos`);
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
        onSuccess: () => toast.success("Documentos enviados para o escritório."),
        onError: (error) => {
          const message = getErrorMessage(error);
          setSubmitError(message);
          // "<arquivo>: o conteúdo ..." names the file; the server deleted it, so it must be sent again.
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
            <span className="font-semibold">O escritório devolveu o envio anterior: </span>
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
          <span className="hidden sm:inline">Arraste os arquivos aqui ou escolha no computador</span>
          <span className="sm:hidden">Escolha os arquivos ou tire uma foto</span>
        </p>
        <p className="m-0 text-xs text-de-ink-subtle">PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, CSV, TXT ou XML. Até 50 MB cada, no máximo {UPLOAD_MAX_FILES} arquivos.</p>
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
          Escolher arquivos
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
                    {formatFileSize(it.file.size)}
                    {it.status === "uploading" && ` · Enviando ${it.progress}%`}
                    {it.status === "done" && " · Pronto"}
                  </span>
                </span>
                {it.status === "done" && <CheckCircle2 className="size-4 shrink-0 text-de-success" aria-hidden="true" />}
                {it.status === "uploading" && <Spinner className="text-de-ink-subtle" aria-label="Enviando" />}
                {it.status === "error" && !it.final && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void upload(it)} disabled={submit.isPending}>
                    <RotateCcw />
                    Tentar de novo
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(it.id)}
                  disabled={submit.isPending}
                  aria-label={`Remover ${it.file.name}`}
                  className="size-11 sm:size-8"
                >
                  <X />
                </Button>
              </div>
              {it.status === "uploading" && (
                <div className="h-1.5 overflow-hidden rounded-full bg-de-surface-sunken" role="progressbar" aria-valuenow={it.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Envio de ${it.file.name}`}>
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
          Enviar para o escritório
        </Button>
      </div>
      <div aria-live="polite" className="sr-only">{announcement}</div>
      {busy && <p className="m-0 text-right text-xs text-de-ink-subtle">Aguarde o fim dos envios para continuar.</p>}
    </section>
  );
}
