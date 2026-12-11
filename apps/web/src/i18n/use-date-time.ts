import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";

/** "dd/MM/yyyy às HH:mm" in pt-BR, "MM/dd/yyyy at h:mm a" in English, from locale tokens. */
export function useDateTime() {
  const t = useTranslations();
  const locale = useDateFnsLocale();
  return (value: string | Date) => {
    const date = new Date(value);
    return t("common.dateTime", {
      date: format(date, "P", { locale }),
      time: format(date, "p", { locale }),
    });
  };
}
