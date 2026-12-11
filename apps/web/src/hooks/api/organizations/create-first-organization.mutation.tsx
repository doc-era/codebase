import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CreateFirstOrganizationData = { name: string };

type CreateFirstOrganizationResponse = {
  id: string;
  name: string;
  slug: string;
};

/** Creates an organization for a user who isn't in any (POST /users/me/organizations). */
export const useCreateFirstOrganizationMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    CreateFirstOrganizationResponse,
    Error,
    CreateFirstOrganizationData
  >({
    mutationFn: async (data) => {
      const response = await axios.post("/users/me/organizations", data);
      return response.data;
    },
    // Awaited so the new organization is in the list before the caller
    // navigates to it (the org layout sends users with none back here).
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["user", "organizations"] }),
  });
};
