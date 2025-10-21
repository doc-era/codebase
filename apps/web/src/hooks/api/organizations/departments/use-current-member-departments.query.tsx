import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

interface Department {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CurrentMemberDepartmentsResponse {
  departments: Department[];
}

interface UseCurrentMemberDepartmentsQueryProps {
  organizationId: string;
  enabled?: boolean;
}

export const useCurrentMemberDepartmentsQuery = ({
  organizationId,
  enabled = true,
}: UseCurrentMemberDepartmentsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["departments", "current-member", organizationId],
    queryFn: async () => {
      const response = await axios.get<CurrentMemberDepartmentsResponse>(
        `/organizations/${organizationId}/members/me/departments`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};
