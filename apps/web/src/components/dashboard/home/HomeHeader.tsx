"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { FolderPlus, Upload } from "lucide-react";
import { Button } from "@/components/de";
import { CreateFolderDialog } from "@/components/documents/folders";
import { CreateDocumentDialog } from "@/components/documents/documents";
import { useCurrentUser } from "@/hooks/use-current-user";

function greetingFor(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function HomeHeader({ orgId, orgName }: { orgId: string; orgName?: string }) {
  const dateLocale = useDateFnsLocale();
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);
  // Greeting and date depend on the browser's local time: computed after
  // mount to avoid a hydration mismatch (useCurrentUser is null until then too).
  const [greeting, setGreeting] = useState<{ salutation: string; date: string } | null>(null);
  const firstName = useCurrentUser()?.firstName;

  useEffect(() => {
    const now = new Date();
    setGreeting({
      salutation: greetingFor(now.getHours()),
      date: format(now, "EEEE, d 'de' MMMM 'de' yyyy", { locale: dateLocale }),
    });
  }, [dateLocale]);

  const title = greeting
    ? firstName
      ? `${greeting.salutation}, ${firstName}`
      : greeting.salutation
    : null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 font-de-sans">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em] text-de-ink">
            {title ?? "Início"}
          </h1>
          <p className="m-0 text-sm leading-5 text-de-ink-muted">
            {[orgName, greeting?.date].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCreateFolderOpen(true)}>
            <FolderPlus strokeWidth={1.75} aria-hidden="true" />
            Nova pasta
          </Button>
          <Button variant="primary" onClick={() => setCreateDocumentOpen(true)}>
            <Upload strokeWidth={1.75} aria-hidden="true" />
            Enviar documento
          </Button>
        </div>
      </div>

      <CreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        organizationId={orgId}
        parentFolderId={undefined}
      />
      <CreateDocumentDialog
        open={createDocumentOpen}
        onOpenChange={setCreateDocumentOpen}
        organizationId={orgId}
        folderId={undefined}
      />
    </>
  );
}
