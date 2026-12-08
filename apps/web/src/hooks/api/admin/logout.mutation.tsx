import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { adminLogout } from "@/lib/session";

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
      // Clear admin token, admin data and cached queries, then go to login
      adminLogout();
    },
  });
};
