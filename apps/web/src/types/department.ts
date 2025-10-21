export interface Department {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  memberCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentWithMembers extends Department {
  members: DepartmentMember[];
}

export interface DepartmentMember {
  id: string;
  userId: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
}

export interface ListDepartmentsResponse {
  departments: Department[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateDepartmentData {
  name: string;
  description?: string;
}

export interface UpdateDepartmentData {
  name?: string;
  description?: string;
}

export interface AssignMemberDepartmentsData {
  departmentIds: string[];
}












