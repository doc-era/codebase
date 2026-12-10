"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api, getErrorMessage } from "@/lib/api";
import { toast } from "sonner";

type Me = { customerName?: string; organizationName?: string };

// Placeholder home: the documents list arrives with the next task.
export default function HomePage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    api.get<Me>("/auth/me").then((res) => setMe(res.data)).catch(() => undefined);
  }, []);

  async function logout() {
    try {
      await api.post("/auth/logout");
      router.replace("/entrar");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-de-ink">
          {me?.customerName ? `Olá, ${me.customerName}` : "Portal do cliente"}
        </h1>
        <Button variant="outline" onClick={logout}>
          Sair
        </Button>
      </div>
    </main>
  );
}
