"use client";

import * as React from "react";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseDate, formatDateToString } from "@/lib/baseUtils";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  value?: string; // formato YYYY-MM-DD
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  disabled,
  placeholder,
  className,
}: DatePickerProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [open, setOpen] = React.useState(false);

  // Converte string YYYY-MM-DD para Date (sem timezone issues)
  const dateValue = React.useMemo(() => {
    if (!value) return undefined;
    try {
      return parseDate(value);
    } catch {
      return undefined;
    }
  }, [value]);

  // Formata a data para exibição
  const displayValue = React.useMemo(() => {
    if (!dateValue) return placeholder ?? t("common.ui.selectDate");
    return format(dateValue, "PPP", { locale: dateLocale });
  }, [dateValue, placeholder, dateLocale, t]);

  const handleSelect = (date: Date | undefined) => {
    if (!date) {
      onChange("");
      return;
    }

    // Converte Date para string YYYY-MM-DD (usando valores locais, sem timezone)
    const formatted = formatDateToString(date);
    onChange(formatted);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !dateValue && "text-muted-foreground",
            className
          )}
          disabled={disabled}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {displayValue}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={dateValue}
          onSelect={handleSelect}
          captionLayout="dropdown"
          disabled={disabled}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
