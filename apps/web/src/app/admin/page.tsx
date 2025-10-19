"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  console.log("AQUI");

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem("adminAccessToken");
    const admin = localStorage.getItem("admin");

    if (token && admin) {
      router.push("/admin/dashboard");
    } else {
      router.push("/admin/auth/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
    </div>
  );
}
