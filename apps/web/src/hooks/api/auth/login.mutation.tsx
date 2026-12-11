import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";
import { startSession } from "@/lib/session";

type LoginData = {
  email: string;
  password: string;
};

export type LoginResponse = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
  organizations: Array<{
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  }>;
  /** The account's language, read from the profile right after login (null if that read failed). */
  language: string | null;
};

export const useLoginMutation = () => {
  const axios = usePublicAxios();

  return useMutation<LoginResponse, Error, LoginData>({
    mutationFn: async (data: LoginData) => {
      const response = await axios.post<Omit<LoginResponse, "language">>("/auth/login", data);
      // The login response has no language: read it now (the session cookie is
      // set) so the dashboard opens in the account's language. Best effort.
      const language = await axios
        .get<{ language?: string }>("/auth/profile")
        .then((r) => r.data.language ?? null)
        .catch(() => null);
      return { ...response.data, language };
    },
    onSuccess: (data) => {
      // The API set the session cookie; store the user and drop any data cached for a previous user
      startSession(data.user);
      // Organizations will be handled in the component
    },
  });
};
