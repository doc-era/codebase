import type { BadgeTone } from "@/components/de";

/** Signature request / batch status, in words and Doc Era badge tones. */
export const REQUEST_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Aguardando", tone: "warning" },
  in_progress: { label: "Em andamento", tone: "info" },
  completed: { label: "Concluída", tone: "success" },
  cancelled: { label: "Cancelada", tone: "neutral" },
  expired: { label: "Expirada", tone: "danger" },
};

export function statusOf(status: string) {
  return REQUEST_STATUS[status] ?? { label: status, tone: "neutral" as BadgeTone };
}
