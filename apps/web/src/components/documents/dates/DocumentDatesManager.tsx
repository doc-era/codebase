"use client";

import { useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/de";
import { parseDate } from "@/lib/baseUtils";
import { cn } from "@/lib/utils";
import { datePickerClass, iconButtonClass, inputClass, labelClass } from "../ui";

export interface DocumentDateInput {
  id?: string;
  label: string;
  date: string;
}

interface DocumentDatesManagerProps {
  dates: DocumentDateInput[];
  onChange: (dates: DocumentDateInput[]) => void;
  disabled?: boolean;
}

export function DocumentDatesManager({ dates, onChange, disabled = false }: DocumentDatesManagerProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newDate, setNewDate] = useState("");

  const resetForm = () => {
    setNewLabel("");
    setNewDate("");
  };

  const handleAdd = () => {
    if (!newLabel.trim() || !newDate) return;
    onChange([...dates, { label: newLabel.trim(), date: newDate }]);
    resetForm();
    setIsAdding(false);
  };

  const handleEdit = (index: number) => {
    const dateToEdit = dates[index];
    setEditingId(dateToEdit.id || `temp-${index}`);
    setNewLabel(dateToEdit.label);
    setNewDate(dateToEdit.date);
  };

  const handleSaveEdit = (index: number) => {
    if (!newLabel.trim() || !newDate) return;
    const updatedDates = [...dates];
    updatedDates[index] = { ...updatedDates[index], label: newLabel.trim(), date: newDate };
    onChange(updatedDates);
    setEditingId(null);
    resetForm();
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    resetForm();
  };

  const handleRemove = (index: number) => {
    onChange(dates.filter((_, i) => i !== index));
  };

  const handleCancel = () => {
    setIsAdding(false);
    resetForm();
  };

  return (
    <div className="flex flex-col gap-2.5 font-de-sans text-de-ink">
      <div className="flex items-center justify-between gap-2">
        <span className={labelClass}>{t("documents.dates.manager.title")}</span>
        {!isAdding && !editingId && (
          <Button size="sm" onClick={() => setIsAdding(true)} disabled={disabled}>
            <Plus strokeWidth={2} aria-hidden="true" />
            {t("documents.dates.manager.add")}
          </Button>
        )}
      </div>

      {dates.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {dates.map((date, index) => {
            const dateId = date.id || `temp-${index}`;

            if (editingId === dateId) {
              return (
                <li
                  key={dateId}
                  className="flex items-start gap-2 rounded-de-md border border-de-border bg-de-surface-sunken p-3"
                >
                  <div className="flex flex-1 flex-col gap-2">
                    <input
                      aria-label={t("documents.dates.manager.descriptionLabel")}
                      className={inputClass}
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={t("documents.dates.manager.descriptionPlaceholderShort")}
                      disabled={disabled}
                    />
                    <DatePicker value={newDate} onChange={setNewDate} disabled={disabled} className={datePickerClass} />
                  </div>
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      className={iconButtonClass}
                      aria-label={t("documents.dates.manager.save")}
                      onClick={() => handleSaveEdit(index)}
                      disabled={disabled || !newLabel.trim() || !newDate}
                    >
                      <Check strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={iconButtonClass}
                      aria-label={t("documents.dates.manager.cancelEdit")}
                      onClick={handleCancelEdit}
                      disabled={disabled}
                    >
                      <X strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            }

            return (
              <li
                key={dateId}
                className="flex items-center justify-between gap-2 rounded-de-md border border-de-border py-2 pr-1.5 pl-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-sm font-medium break-words">{date.label}</p>
                  <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">
                    {format(parseDate(date.date), "PPP", { locale: dateLocale })}
                  </p>
                </div>
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    className={iconButtonClass}
                    aria-label={t("documents.dates.manager.edit", { label: date.label })}
                    onClick={() => handleEdit(index)}
                    disabled={disabled || isAdding || !!editingId}
                  >
                    <Pencil strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={cn(iconButtonClass, "hover:bg-de-danger-soft hover:text-de-danger")}
                    aria-label={t("documents.dates.manager.remove", { label: date.label })}
                    onClick={() => handleRemove(index)}
                    disabled={disabled || isAdding || !!editingId}
                  >
                    <X strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {isAdding && (
        <div className="flex flex-col gap-3 rounded-de-md border border-de-border bg-de-surface-sunken p-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="date-label" className={labelClass}>
              {t("documents.dates.manager.descriptionLabel")}
            </label>
            <input
              id="date-label"
              className={inputClass}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={t("documents.dates.manager.descriptionPlaceholder")}
              disabled={disabled}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("documents.dates.manager.dateLabel")}</span>
            <DatePicker value={newDate} onChange={setNewDate} disabled={disabled} className={datePickerClass} />
          </div>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" onClick={handleAdd} disabled={disabled || !newLabel.trim() || !newDate}>
              <Check strokeWidth={2} aria-hidden="true" />
              {t("documents.dates.manager.submit")}
            </Button>
            <Button size="sm" onClick={handleCancel} disabled={disabled}>
              {t("documents.dates.manager.cancel")}
            </Button>
          </div>
        </div>
      )}

      {dates.length === 0 && !isAdding && (
        <p className="m-0 text-[13px] text-de-ink-muted">{t("documents.dates.manager.empty")}</p>
      )}
    </div>
  );
}
