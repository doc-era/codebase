"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const user = localStorage.getItem("user");

    if (token && user) {
      // Check if user has organizations
      const organizationsStr = localStorage.getItem("organizations");

      if (organizationsStr) {
        try {
          const organizations = JSON.parse(organizationsStr);

          if (organizations && organizations.length > 0) {
            // Check if there's a current organization saved
            const currentOrgStr = localStorage.getItem("currentOrganization");

            if (currentOrgStr) {
              try {
                const currentOrg = JSON.parse(currentOrgStr);
                // Redirect to the current organization
                router.push(`/dashboard/${currentOrg.id}`);
                return;
              } catch {
                // If parsing fails, continue to use first organization
              }
            }

            // Redirect to the first organization
            router.push(`/dashboard/${organizations[0].id}`);
          } else {
            // No organizations found, redirect to a setup page or login
            // For now, redirect to login to fetch organizations
            router.push("/auth/login");
          }
        } catch {
          // If parsing fails, redirect to login
          router.push("/auth/login");
        }
      } else {
        // No organizations in storage, redirect to login to fetch them
        router.push("/auth/login");
      }
    } else {
      router.push("/auth/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
    </div>
  );
}
