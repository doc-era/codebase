"use client";

import { UserRound } from "lucide-react";
import { Notice } from "../ui";

export function EmptyState() {
  return (
    <Notice icon={<UserRound strokeWidth={1.75} />} title="Cliente não encontrado">
      Ele pode ter sido excluído.
    </Notice>
  );
}
