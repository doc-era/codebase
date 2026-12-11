import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";

/** "dd/MM/yyyy às HH:mm" in pt-BR, "MM/dd/yyyy at h:mm a" in English, from locale tokens. */
export function useSignatureDateTime() {
  const t = useTranslations();
  const locale = useDateFnsLocale();
  return (iso: string) => {
    const date = new Date(iso);
    return t("signing.sender.dateTime", {
      date: format(date, "P", { locale }),
      time: format(date, "p", { locale }),
    });
  };
}
