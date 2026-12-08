import { useMutation } from "@tanstack/react-query";
import { adminLogout } from "@/lib/session";

export const useAdminLogoutMutation = () =>
  useMutation<void, Error, void>({
    // adminLogout() asks the API to clear the session cookie, then clears the
    // stored admin and cached queries and goes to the login page.
    mutationFn: async () => adminLogout(),
  });
