import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DepartmentMember, DepartmentWithMembers } from "@/types/department";

interface UseMemberDepartmentsProps {
  organizationId: string;
  enabled?: boolean;
}

/**
 * Hook to fetch all departments and their members.
 * This allows us to determine which departments each member belongs to.
 */
export const useMemberDepartments = ({
  organizationId,
  enabled = true,
}: UseMemberDepartmentsProps) => {
  const axios = useAxios();

  const query = useQuery({
    queryKey: ["organizations", organizationId, "departments", "with-members"],
    queryFn: async () => {
      // Fetch all departments with their members
      // Note: This fetches the list first, then we'd need to fetch each department's details
      // For now, we'll use the list and fetch details as needed
      const listResponse = await axios.get(
        `/organizations/${organizationId}/departments?page=1&limit=100`
      );

      const departmentIds = listResponse.data.departments.map(
        (d: DepartmentWithMembers) => d.id
      );

      // Fetch each department's details to get members
      const departmentDetailsPromises = departmentIds.map((id: string) =>
        axios.get<DepartmentWithMembers>(
          `/organizations/${organizationId}/departments/${id}`
        )
      );

      const departmentDetails = await Promise.all(departmentDetailsPromises);
      return departmentDetails.map((res) => res.data);
    },
    enabled: enabled && !!organizationId,
    staleTime: 30000, // 30 seconds
  });

  // Helper function to get department IDs for a specific member
  const getMemberDepartmentIds = (memberId: string): string[] => {
    if (!query.data) return [];

    return query.data
      .filter((dept) =>
        dept.members.some((m: DepartmentMember) => m.id === memberId)
      )
      .map((dept) => dept.id);
  };

  return {
    ...query,
    getMemberDepartmentIds,
  };
};
