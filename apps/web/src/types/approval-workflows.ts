import { ApprovalPolicyTriggerType } from "./enums";

export interface OrganizationRole {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  membersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationMemberRole {
  id: string;
  organizationMemberId: string;
  organizationRoleId: string;
  assignedAt: string;
  assignedByMemberId: string;
  role?: OrganizationRole;
}

export interface ApprovalPolicyStep {
  id: string;
  approvalPolicyId: string;
  stepOrder: number;
  stepName: string;
  approverRoleIds: string[];
  approverRoles?: OrganizationRole[];
  isRequired: boolean;
  slaHours: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalPolicy {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: ApprovalPolicyTriggerType;
  documentTypes: string[] | null;
  createdByMemberId: string;
  steps: ApprovalPolicyStep[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleDto {
  name: string;
  description?: string;
}

export interface UpdateRoleDto {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface AssignRolesDto {
  roleIds: string[];
}

export interface CreateApprovalPolicyStepDto {
  stepName: string;
  approverRoleIds: string[];
  isRequired?: boolean;
  slaHours?: number;
}

export interface CreateApprovalPolicyDto {
  name: string;
  description?: string;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypes?: string[];
  steps: CreateApprovalPolicyStepDto[];
}

export interface UpdateApprovalPolicyDto {
  name?: string;
  description?: string;
  isActive?: boolean;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypes?: string[];
}

export interface UpdateApprovalPolicyStepsDto {
  steps: CreateApprovalPolicyStepDto[];
}

export interface PolicyValidationWarning {
  stepOrder: number;
  stepName: string;
  roleId: string;
  roleName: string;
  message: string;
}

export interface PolicyValidationSummary {
  totalSteps: number;
  stepsWithWarnings: number;
  rolesWithoutMembers: number;
}

export interface PolicyValidationResult {
  isValid: boolean;
  warnings: PolicyValidationWarning[];
  summary: PolicyValidationSummary;
}

export interface ListRolesResponse {
  roles: OrganizationRole[];
}

export interface ListMemberRolesResponse {
  roles: OrganizationRole[];
}

export interface ListMembersByRoleResponse {
  roleId: string;
  roleName: string;
  members: Array<{
    memberId: string;
    memberName: string;
    memberEmail: string;
    assignedAt: string;
  }>;
}

export interface ListApprovalPoliciesQuery {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface ListApprovalPoliciesResponse {
  policies: ApprovalPolicy[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
