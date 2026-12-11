"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp, Folder, X } from "lucide-react";
import { Button } from "@/components/de";
import { inputClass } from "@/components/customers/ui";
import type { Translate } from "@/i18n/translate";

export const MAX_TEMPLATE_FOLDERS = 20;
const MAX_NAME_LENGTH = 120;

/** Mirrors the API validation so the user sees the problem before saving. */
function validateName(t: Translate, raw: string, current: string[]): string | null {
  const name = raw.trim();
  if (!name) return t("errors.customers.folderTemplate.nameEmpty");
  if (name.includes("/")) return t("errors.customers.folderTemplate.nameSlash");
  if (name.length > MAX_NAME_LENGTH) {
    return t("errors.customers.folderTemplate.nameMax", { max: MAX_NAME_LENGTH });
  }
  if (current.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    return t("errors.customers.folderTemplate.repeated", { names: name });
  }
  if (current.length >= MAX_TEMPLATE_FOLDERS) {
    return t("errors.customers.folderTemplate.max", { max: MAX_TEMPLATE_FOLDERS });
  }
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
  const t = useTranslations();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const message = validateName(t, draft, value);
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
                    aria-label={t("customers.folderTemplate.moveUp", { name })}
                  >
                    <ChevronUp className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, 1)}
                    disabled={index === value.length - 1}
                    aria-label={t("customers.folderTemplate.moveDown", { name })}
                  >
                    <ChevronDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                    aria-label={t("customers.folderTemplate.remove", { name })}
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
            placeholder={t("customers.folderTemplate.namePlaceholder")}
            aria-label={t("customers.folderTemplate.nameAria")}
            aria-invalid={error ? true : undefined}
          />
          <Button size="sm" onClick={add} disabled={!draft.trim()}>
            {t("customers.folderTemplate.add")}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-de-danger">
          {error}
        </p>
      )}
      <p className="text-[13px] text-de-ink-muted">
        {helperText ?? t("customers.folderTemplate.helper")}
      </p>
    </div>
  );
}
