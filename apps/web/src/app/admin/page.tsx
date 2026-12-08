"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_LOGIN_PATH, hasAdminSession } from "@/lib/session";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace(hasAdminSession() ? "/admin/dashboard" : ADMIN_LOGIN_PATH);
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
    </div>
  );
}
