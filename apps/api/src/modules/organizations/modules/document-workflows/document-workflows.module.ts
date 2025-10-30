import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Models
import OrganizationRole from '../../../../database/models/organization-role.model';
import OrganizationMemberRole from '../../../../database/models/organization-member-role.model';
import ApprovalPolicy from '../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../database/models/approval-policy-step.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import ApprovalWorkflow from '../../../../database/models/approval-workflow.model';
import ApprovalWorkflowStep from '../../../../database/models/approval-workflow-step.model';
import ApprovalAction from '../../../../database/models/approval-action.model';
import Document from '../../../../database/models/document.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import { DocumentType } from '../../../../database/models/document-type.model';
import { ApprovalPolicyDocumentType } from '../../../../database/models/approval-policy-document-type.model';

// Modules
import { OrganizationProductsModule } from '../products/products.module';
import { EventsModule } from '../../../events/events.module';

// Use Cases - Roles
import { ListRolesUseCase } from './useCases/roles/list-roles.useCase';
import { CreateRoleUseCase } from './useCases/roles/create-role.useCase';
import { UpdateRoleUseCase } from './useCases/roles/update-role.useCase';
import { DeleteRoleUseCase } from './useCases/roles/delete-role.useCase';
import { AssignRoleToMemberUseCase } from './useCases/roles/assign-role-to-member.useCase';
import { RemoveRoleFromMemberUseCase } from './useCases/roles/remove-role-from-member.useCase';
import { ListMemberRolesUseCase } from './useCases/roles/list-member-roles.useCase';
import { ListMembersByRoleUseCase } from './useCases/roles/list-members-by-role.useCase';

// Use Cases - Policies
import { CreateApprovalPolicyUseCase } from './useCases/policies/create-approval-policy.useCase';
import { ListApprovalPoliciesUseCase } from './useCases/policies/list-approval-policies.useCase';
import { GetApprovalPolicyUseCase } from './useCases/policies/get-approval-policy.useCase';
import { UpdateApprovalPolicyUseCase } from './useCases/policies/update-approval-policy.useCase';
import { UpdateApprovalPolicyStepsUseCase } from './useCases/policies/update-approval-policy-steps.useCase';
import { DeleteApprovalPolicyUseCase } from './useCases/policies/delete-approval-policy.useCase';
import { ValidatePolicyUseCase } from './useCases/policies/validate-policy.useCase';

// Use Cases - Workflows
import { InitiateApprovalWorkflowUseCase } from './useCases/workflows/initiate-approval-workflow.useCase';
import { GetDocumentWorkflowsUseCase } from './useCases/workflows/get-document-workflows.useCase';
import { CancelApprovalWorkflowUseCase } from './useCases/workflows/cancel-approval-workflow.useCase';

// Use Cases - Actions
import { ApproveStepUseCase } from './useCases/actions/approve-step.useCase';
import { RejectStepUseCase } from './useCases/actions/reject-step.useCase';
import { ListPendingApprovalsUseCase } from './useCases/actions/list-pending-approvals.useCase';

// Controllers - Roles
import { CreateRoleController } from './controllers/roles/create-role.controller';
import { ListRolesController } from './controllers/roles/list-roles.controller';
import { UpdateRoleController } from './controllers/roles/update-role.controller';
import { DeleteRoleController } from './controllers/roles/delete-role.controller';
import { AssignRoleController } from './controllers/roles/assign-role.controller';
import { RemoveRoleController } from './controllers/roles/remove-role.controller';
import { ListMemberRolesController } from './controllers/roles/list-member-roles.controller';
import { ListMembersByRoleController } from './controllers/roles/list-members-by-role.controller';

// Controllers - Policies
import { CreateApprovalPolicyController } from './controllers/policies/create-approval-policy.controller';
import { ListApprovalPoliciesController } from './controllers/policies/list-approval-policies.controller';
import { GetApprovalPolicyController } from './controllers/policies/get-approval-policy.controller';
import { UpdateApprovalPolicyController } from './controllers/policies/update-approval-policy.controller';
import { UpdateApprovalPolicyStepsController } from './controllers/policies/update-approval-policy-steps.controller';
import { DeleteApprovalPolicyController } from './controllers/policies/delete-approval-policy.controller';
import { ValidatePolicyController } from './controllers/policies/validate-policy.controller';

// Controllers - Workflows
import { InitiateApprovalWorkflowController } from './controllers/workflows/initiate-approval-workflow.controller';
import { GetDocumentWorkflowsController } from './controllers/workflows/get-document-workflows.controller';
import { ApproveStepController } from './controllers/workflows/approve-step.controller';
import { RejectStepController } from './controllers/workflows/reject-step.controller';
import { ListPendingApprovalsController } from './controllers/workflows/list-pending-approvals.controller';
import { CancelWorkflowController } from './controllers/workflows/cancel-workflow.controller';

// Publishers
import { ApprovalWorkflowCreatedPublisher } from './events/approvalWorkflowCreated.publisher';
import { ApprovalWorkflowCompletedPublisher } from './events/approvalWorkflowCompleted.publisher';
import { ApprovalStepCompletedPublisher } from './events/approvalStepCompleted.publisher';

// Listeners
import { DocumentCreatedListener } from './events/documentCreated.listener';
import { DocumentVersionCreatedListener } from './events/documentVersionCreated.listener';

// Guards
import { WorkflowsProductGuard } from '../../guards/workflows-product.guard';
import { DocumentDocumentType } from '../../../../database/models/document-document-type.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      OrganizationRole,
      OrganizationMemberRole,
      ApprovalPolicy,
      ApprovalPolicyStep,
      OrganizationMember,
      ApprovalWorkflow,
      ApprovalWorkflowStep,
      ApprovalAction,
      Document,
      DocumentVersion,
      DocumentType,
      ApprovalPolicyDocumentType,
      DocumentDocumentType,
    ]),
    OrganizationProductsModule,
    EventsModule,
  ],
  controllers: [
    // Role controllers
    CreateRoleController,
    ListRolesController,
    UpdateRoleController,
    DeleteRoleController,
    AssignRoleController,
    RemoveRoleController,
    ListMemberRolesController,
    ListMembersByRoleController,

    // Policy controllers
    CreateApprovalPolicyController,
    ListApprovalPoliciesController,
    GetApprovalPolicyController,
    UpdateApprovalPolicyController,
    UpdateApprovalPolicyStepsController,
    DeleteApprovalPolicyController,
    ValidatePolicyController,

    // Workflow controllers
    InitiateApprovalWorkflowController,
    GetDocumentWorkflowsController,
    ApproveStepController,
    RejectStepController,
    ListPendingApprovalsController,
    CancelWorkflowController,
  ],
  providers: [
    // Role use cases
    ListRolesUseCase,
    CreateRoleUseCase,
    UpdateRoleUseCase,
    DeleteRoleUseCase,
    AssignRoleToMemberUseCase,
    RemoveRoleFromMemberUseCase,
    ListMemberRolesUseCase,
    ListMembersByRoleUseCase,

    // Policy use cases
    CreateApprovalPolicyUseCase,
    ListApprovalPoliciesUseCase,
    GetApprovalPolicyUseCase,
    UpdateApprovalPolicyUseCase,
    UpdateApprovalPolicyStepsUseCase,
    DeleteApprovalPolicyUseCase,
    ValidatePolicyUseCase,

    // Workflow use cases
    InitiateApprovalWorkflowUseCase,
    GetDocumentWorkflowsUseCase,
    CancelApprovalWorkflowUseCase,

    // Action use cases
    ApproveStepUseCase,
    RejectStepUseCase,
    ListPendingApprovalsUseCase,

    // Publishers
    ApprovalWorkflowCreatedPublisher,
    ApprovalWorkflowCompletedPublisher,
    ApprovalStepCompletedPublisher,

    // Listeners
    DocumentCreatedListener,
    DocumentVersionCreatedListener,

    // Guards
    WorkflowsProductGuard,
  ],
  exports: [
    // Export use cases that might be needed by other modules
    ListRolesUseCase,
    ListMemberRolesUseCase,
    ListMembersByRoleUseCase,
    ValidatePolicyUseCase,
    InitiateApprovalWorkflowUseCase,
    GetDocumentWorkflowsUseCase,
    ListPendingApprovalsUseCase,
  ],
})
export class DocumentWorkflowsModule {}
