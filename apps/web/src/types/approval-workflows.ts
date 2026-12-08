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
  documentTypes?: Array<{
    id: string;
    name: string;
  }>;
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
  documentTypeIds?: string[];
  steps: CreateApprovalPolicyStepDto[];
}

export interface UpdateApprovalPolicyDto {
  name?: string;
  description?: string;
  isActive?: boolean;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypeIds?: string[];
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

// Approval Workflows
export interface ApprovalAction {
  id: string;
  action: "approved" | "rejected";
  comment: string | null;
  actionAt: string;
  approver: {
    id: string;
    name: string;
  };
}

export enum ApprovalWorkflowStepStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
  SKIPPED = "skipped",
}

export interface ApprovalWorkflowStep {
  id: string;
  stepOrder: number;
  stepName: string;
  status: ApprovalWorkflowStepStatus;
  isRequired: boolean;
  dueAt: string | null;
  completedAt: string | null;
  actions: ApprovalAction[];
}

export enum ApprovalWorkflowStatus {
  PENDING = "pending",
  IN_PROGRESS = "in_progress",
  APPROVED = "approved",
  REJECTED = "rejected",
  CANCELLED = "cancelled",
}

export interface ApprovalWorkflow {
  id: string;
  documentId: string;
  documentVersionId: string;
  approvalPolicyId: string;
  status: ApprovalWorkflowStatus;
  currentStepOrder: number;
  policy: {
    id: string;
    name: string;
  };
  version: {
    id: string;
    versionNumber: number;
    uploadedBy: {
      name: string;
    };
    createdAt: string;
  };
  initiatedBy: {
    id: string;
    name: string;
  };
  steps: ApprovalWorkflowStep[];
  createdAt: string;
  completedAt: string | null;
}

export interface InitiateApprovalWorkflowDto {
  policyId: string;
  documentVersionId: string;
}

export interface ApproveStepDto {
  comment?: string;
}

export interface RejectStepDto {
  comment: string;
}

export interface ListPendingApprovalsQuery {
  page?: number;
  limit?: number;
}

export interface PendingApprovalWorkflow {
  id: string;
  status: string;
  currentStepOrder: number;
  document: {
    id: string;
    name: string;
    type: string;
  };
  policy: {
    id: string;
    name: string;
  };
  currentStep: {
    id: string;
    stepOrder: number;
    stepName: string;
    /** Rejecting a required step ends the whole flow. */
    isRequired: boolean;
    dueAt: string | null;
  };
  initiatedBy: {
    id: string;
    name: string;
  };
  createdAt: string;
}

export interface ListPendingApprovalsResponse {
  workflows: PendingApprovalWorkflow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
