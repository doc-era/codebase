import { useRouter } from "next/navigation";

export const useCTAButtonClick = (preCtaCallback?: () => void) => {
  const router = useRouter();

  const handleCTAButtonClick = () => {
    preCtaCallback?.();
    // Check if user is logged in
    const token = localStorage.getItem("accessToken");
    const user = localStorage.getItem("user");

    if (token && user) {
      // Check if user has a current organization saved
      const currentOrgId = localStorage.getItem("currentOrgId");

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
