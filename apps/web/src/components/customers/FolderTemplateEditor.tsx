"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Folder, X } from "lucide-react";
import { Button } from "@/components/de";
import { inputClass } from "@/components/customers/ui";

export const MAX_TEMPLATE_FOLDERS = 20;
const MAX_NAME_LENGTH = 120;

/** Mirrors the API validation so the user sees the problem before saving. */
function validateName(raw: string, current: string[]): string | null {
  const name = raw.trim();
  if (!name) return "O nome da pasta não pode ficar vazio";
  if (name.includes("/")) return 'O nome da pasta não pode ter "/"';
  if (name.length > MAX_NAME_LENGTH) return "O nome da pasta pode ter até 120 caracteres";
  if (current.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    return `Pastas repetidas: ${name}`;
  }
  if (current.length >= MAX_TEMPLATE_FOLDERS) return "Use até 20 pastas padrão";
  return null;
}

type Props = {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  /** Overrides the default helper text under the list. */
  helperText?: string;
  id?: string;
};

/** Editable ordered list of folder names (add, remove, reorder). */
export function FolderTemplateEditor({ value, onChange, disabled, helperText, id = "folder-template" }: Props) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const message = validateName(draft, value);
    if (message) {
      setError(message);
      return;
    }
    onChange([...value, draft.trim()]);
    setDraft("");
    setError(null);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const iconButton =
    "inline-flex size-7 items-center justify-center rounded-md text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-col divide-y divide-de-border rounded-md border border-de-border">
          {value.map((name, index) => (
            <li key={name} className="flex items-center gap-2 px-3 py-1.5">
              <Folder className="size-4 shrink-0 text-de-ink-muted" strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
              {!disabled && (
                <>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Mover pasta ${name} para cima`}
                  >
                    <ChevronUp className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, 1)}
                    disabled={index === value.length - 1}
                    aria-label={`Mover pasta ${name} para baixo`}
                  >
                    <ChevronDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                    aria-label={`Remover pasta ${name}`}
                  >
                    <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {!disabled && (
        <div className="flex items-center gap-2">
          <input
            id={id}
            className={inputClass}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={() => {
              // Commit a pending valid name so Save never drops it; keep an invalid one and show why
              if (draft.trim()) add();
            }}
            placeholder="Nome da pasta"
            aria-label="Nome da nova pasta"
            aria-invalid={error ? true : undefined}
          />
          <Button size="sm" onClick={add} disabled={!draft.trim()}>
            Adicionar pasta
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-de-danger">
          {error}
        </p>
      )}
      <p className="text-[13px] text-de-ink-muted">
        {helperText ?? "Criadas dentro de cada pasta nova. Nunca renomeamos nem apagamos pastas."}
      </p>
    </div>
  );
}
