import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";

export const useAdminLogoutMutation = () => {
  const axios = useAdminAxios();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      // Call logout endpoint (optional, as token invalidation is client-side)
      try {
        await axios.post("/admin/auth/logout");
      } catch (error) {
        // Continue with local cleanup even if API call fails
        console.error("Logout API error:", error);
      }
    },
    onSuccess: () => {
      // Clear admin token and data from localStorage
      localStorage.removeItem("adminAccessToken");
      localStorage.removeItem("admin");
      // Redirect to admin login page
      window.location.href = "/admin/auth/login";
    },
  });
};
