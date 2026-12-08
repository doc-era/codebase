import { useRouter } from "next/navigation";
import { getAccessToken, getStoredUser, SESSION_KEYS } from "@/lib/session";

export const useCTAButtonClick = (preCtaCallback?: () => void) => {
  const router = useRouter();

  const handleCTAButtonClick = () => {
    preCtaCallback?.();
    // Check if user is logged in
    if (getAccessToken() && getStoredUser()) {
      // Check if user has a current organization saved
      let currentOrgId: string | null = null;
      try {
        currentOrgId = localStorage.getItem(SESSION_KEYS.currentOrgId);
      } catch {
        currentOrgId = null;
      }

      if (currentOrgId) {
        // Redirect to the current organization
        router.push(`/dashboard/${currentOrgId}`);
      } else {
        // No organization saved, redirect to dashboard (will auto-select first org)
        router.push("/dashboard");
      }
    } else {
      router.push("/auth/login");
    }
  };

  return { handleCTAButtonClick };
};
