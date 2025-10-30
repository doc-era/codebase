# Approval Workflows - Phase 1 Implementation Summary

## ✅ Completed (Backend)

### 1. Database Models & Migrations

All database models and migrations have been created:

#### Models Created:

- **OrganizationRole** (`apps/api/src/database/models/organization-role.model.ts`)
  - Stores organizational roles (system and custom)
  - No slug field (as requested)
  - Unique constraint on (organizationId, name)

- **OrganizationMemberRole** (`apps/api/src/database/models/organization-member-role.model.ts`)
  - Junction table for member-role assignments
  - Tracks who assigned and when

- **ApprovalPolicy** (`apps/api/src/database/models/approval-policy.model.ts`)
  - Approval policy definitions
  - Support for manual/auto triggers
  - Document type filtering

- **ApprovalPolicyStep** (`apps/api/src/database/models/approval-policy-step.model.ts`)
  - Sequential policy steps
  - Role-based approvers (array of role IDs)
  - SLA tracking support

#### Migrations Created:

1. `20251028000001-create-organization-roles-table.js`
2. `20251028000002-create-organization-member-roles-table.js`
3. `20251028000003-create-approval-policies-table.js`
4. `20251028000004-create-approval-policy-steps-table.js`
5. `20251028000005-seed-predefined-organization-roles.js` (10 predefined roles in pt-BR)
6. `20251028000006-create-document-workflows-product.js`
7. `20251028000007-add-workflow-permissions.js` (9 new permissions)

### 2. Use Cases Implemented

#### Role Management (8 use cases)

✅ `list-roles.useCase.ts` - List all roles (system + custom)
✅ `create-role.useCase.ts` - Create custom roles
✅ `update-role.useCase.ts` - Update custom roles only
✅ `delete-role.useCase.ts` - Soft delete with policy validation
✅ `assign-role-to-member.useCase.ts` - Assign multiple roles to members
✅ `remove-role-from-member.useCase.ts` - Remove role from member
✅ `list-member-roles.useCase.ts` - Get roles for a specific member
✅ `list-members-by-role.useCase.ts` - Get members with a specific role

#### Approval Policies (6 use cases)

✅ `create-approval-policy.useCase.ts` - Create policy with steps
✅ `list-approval-policies.useCase.ts` - Paginated list with filters
✅ `get-approval-policy.useCase.ts` - Get policy with steps
✅ `update-approval-policy.useCase.ts` - Update policy metadata
✅ `delete-approval-policy.useCase.ts` - Soft delete policy
✅ `validate-policy.useCase.ts` - Validation with warnings (not blocking)

#### Product Management

✅ `check-workflows-product-active.useCase.ts` - Check if org has product enabled

### 3. DTOs Created

#### Role DTOs:

- `create-role.dto.ts` - Name, description
- `update-role.dto.ts` - Name, description, isActive
- `assign-roles.dto.ts` - Array of roleIds

#### Policy DTOs:

- `create-approval-policy.dto.ts` - Policy with nested steps
- `update-approval-policy.dto.ts` - Policy metadata
- `list-approval-policies-query.dto.ts` - Pagination and filters

### 4. Controllers Implemented

#### Role Controllers (6 controllers):

✅ `POST /organizations/:orgId/roles` - Create custom role
✅ `GET /organizations/:orgId/roles` - List roles
✅ `PUT /organizations/:orgId/roles/:roleId` - Update role
✅ `DELETE /organizations/:orgId/roles/:roleId` - Delete role
✅ `POST /organizations/:orgId/members/:memberId/roles` - Assign roles
✅ `DELETE /organizations/:orgId/members/:memberId/roles/:roleId` - Remove role
✅ `GET /organizations/:orgId/members/:memberId/roles` - List member roles

#### Policy Controllers (6 controllers):

✅ `POST /organizations/:orgId/approval-policies` - Create policy
✅ `GET /organizations/:orgId/approval-policies` - List policies
✅ `GET /organizations/:orgId/approval-policies/:policyId` - Get policy
✅ `PUT /organizations/:orgId/approval-policies/:policyId` - Update policy
✅ `DELETE /organizations/:orgId/approval-policies/:policyId` - Delete policy
✅ `POST /organizations/:orgId/approval-policies/:policyId/validate` - Validate policy

### 5. Guards & Security

✅ **WorkflowsProductGuard** (`apps/api/src/modules/organizations/guards/workflows-product.guard.ts`)

- Checks if organization has `document-workflows` product active
- Applied to all workflow endpoints
- Returns 403 with helpful message if product not enabled

✅ **Permissions Added:**

- workflows.create / read / update / delete
- roles.create / read / update / delete / assign
- All added to Owner and Admin permission sets

### 6. Module Structure

✅ **DocumentWorkflowsModule** created at:

- `apps/api/src/modules/organizations/modules/document-workflows/`
- Properly registered in OrganizationsModule
- All dependencies wired correctly

### 7. Key Features Implemented

✅ **Role System:**

- Hybrid: 10 pre-defined roles (pt-BR) + custom roles
- Multiple roles per member supported
- System roles cannot be edited/deleted
- Custom roles validated before deletion (check usage in policies)

✅ **Approval Policies:**

- Sequential steps (1, 2, 3...)
- Each step can have multiple approver roles (OR logic)
- SLA tracking support (hours)
- Document type filtering
- Validation endpoint with warnings (not blocking)

✅ **Product Gating:**

- Feature is opt-in via `document-workflows` product
- All endpoints protected by WorkflowsProductGuard
- Graceful error messages for non-subscribers

## 📋 Remaining Work (Frontend + Testing)

### Frontend (TODO):

- [ ] TypeScript types (`apps/web/src/types/approval-workflows.ts`)
- [ ] React Query hooks (roles.ts, approval-policies.ts)
- [ ] Role management UI components
- [ ] Approval policy UI components (with step builder)
- [ ] Settings pages and routes
- [ ] Product feature gate component

### Testing (TODO):

- [ ] Unit tests for all use cases
- [ ] Integration tests for full flows
- [ ] API documentation (Swagger descriptions)

## 🚀 How to Use

### Running Migrations

```bash
cd apps/api
npm run migration:run
```

This will:

1. Create all tables
2. Seed 10 predefined roles for each existing organization
3. Create the document-workflows product
4. Add permissions to Owner/Admin permission sets

### API Endpoints

All endpoints require:

- JWT authentication (`@UseGuards(JwtAuthGuard)`)
- Organization membership (`OrganizationPermissionsGuard`)
- Active workflows product (`WorkflowsProductGuard`)
- Specific permissions (e.g., `@RequireOrgPermission('roles.create')`)

Example request:

```bash
# List roles
GET /organizations/{orgId}/roles
Authorization: Bearer {token}

# Create custom role
POST /organizations/{orgId}/roles
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Analista de Compliance",
  "description": "Responsável por análises de compliance"
}
```

## 📊 Database Schema

```
organization_roles
├── id (UUID, PK)
├── organization_id (UUID, FK → organizations)
├── name (string, unique per org)
├── description (text, nullable)
├── is_system_role (boolean)
├── is_active (boolean)
└── created_at, updated_at

organization_member_roles
├── id (UUID, PK)
├── organization_member_id (UUID, FK → organization_members)
├── organization_role_id (UUID, FK → organization_roles)
├── assigned_at (timestamp)
├── assigned_by_member_id (UUID, FK → organization_members)
└── created_at, updated_at

approval_policies
├── id (UUID, PK)
├── organization_id (UUID, FK → organizations)
├── name (string)
├── description (text, nullable)
├── is_active (boolean)
├── trigger_type (enum: manual, auto_on_upload)
├── document_types (jsonb, nullable)
├── created_by_member_id (UUID, FK → organization_members)
└── created_at, updated_at

approval_policy_steps
├── id (UUID, PK)
├── approval_policy_id (UUID, FK → approval_policies)
├── step_order (integer)
├── step_name (string)
├── approver_role_ids (jsonb array)
├── is_required (boolean)
├── sla_hours (integer, nullable)
└── created_at, updated_at
```

## 🎯 Next Steps

1. **Test the API**: Run migrations and test endpoints with Postman/Insomnia
2. **Frontend Development**: Implement React components and pages
3. **Testing**: Write unit and integration tests
4. **Documentation**: Complete Swagger documentation

## 🔑 Key Design Decisions

1. **No slug field in OrganizationRole**: Roles identified by name (unique per org)
2. **Role-based policies**: Policies reference roles (not members) for flexibility
3. **Validation warnings**: Policy validation warns but doesn't block
4. **Soft deletes**: Roles and policies are marked inactive, not deleted
5. **Product gating**: Feature completely hidden if product not enabled
6. **Sequential steps**: Steps executed in order (1 → 2 → 3)

## 📝 Predefined Roles (pt-BR)

1. Diretor Executivo (CEO)
2. Diretor de RH
3. Diretor Financeiro (CFO)
4. Gerente de Pessoal
5. Gerente de Projetos
6. Coordenador Administrativo
7. Analista Jurídico
8. Analista Financeiro
9. Supervisor de Operações
10. Coordenador de Departamento

These roles are automatically created for each organization when migrations run.
