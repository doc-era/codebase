import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import Customer from './customer.model';
import DocumentFolder from './document-folder.model';
import CustomerServiceFlow from './customer-service-flow.model';
import CustomerServiceFlowStep from './customer-service-flow-step.model';
import ServiceFlowStepDocument from './service-flow-step-document.model';
import OrganizationMember from './organization-member.model';
import CustomerDocumentRequestFile from './customer-document-request-file.model';

/**
 * Lifecycle: pending → submitted (client uploaded) → accepted; a rejection
 * sends it back to pending with a rejection_reason. Cancelled hides it from
 * the client.
 */
export enum CustomerDocumentRequestStatus {
  PENDING = 'pending',
  SUBMITTED = 'submitted',
  ACCEPTED = 'accepted',
  CANCELLED = 'cancelled',
}

export interface CustomerDocumentRequestAttributes {
  id: string;
  organizationId: string;
  customerId: string;
  title: string;
  description: string | null;
  /** 'YYYY-MM-DD' */
  dueDate: string | null;
  status: CustomerDocumentRequestStatus;
  rejectionReason: string | null;
  targetFolderId: string | null;
  customerServiceFlowId: string | null;
  customerServiceFlowStepId: string | null;
  serviceFlowStepDocumentId: string | null;
  createdByMemberId: string | null;
  reviewedByMemberId: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A document the firm asked a client to send through the portal. */
@Table({
  tableName: 'customer_document_requests',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id', 'customer_id', 'status'],
      name: 'customer_document_requests_org_customer_status_idx',
    },
    {
      fields: ['customer_id', { name: 'created_at', order: 'DESC' }],
      name: 'customer_document_requests_customer_created_idx',
    },
  ],
})
export class CustomerDocumentRequest extends Model<CustomerDocumentRequestAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'organization_id' })
  organizationId!: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'customer_id' })
  customerId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  title!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATEONLY, field: 'due_date' })
  dueDate!: string | null;

  // varchar + CHECK (customer_document_requests_status_chk) in the DB.
  @AllowNull(false)
  @Default(CustomerDocumentRequestStatus.PENDING)
  @Column({
    type: DataType.STRING(20),
    validate: { isIn: [Object.values(CustomerDocumentRequestStatus)] },
  })
  status!: CustomerDocumentRequestStatus;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'rejection_reason' })
  rejectionReason!: string | null;

  @ForeignKey(() => DocumentFolder)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'target_folder_id' })
  targetFolderId!: string | null;

  @ForeignKey(() => CustomerServiceFlow)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'customer_service_flow_id' })
  customerServiceFlowId!: string | null;

  @ForeignKey(() => CustomerServiceFlowStep)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'customer_service_flow_step_id' })
  customerServiceFlowStepId!: string | null;

  @ForeignKey(() => ServiceFlowStepDocument)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'service_flow_step_document_id' })
  serviceFlowStepDocumentId!: string | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'created_by_member_id' })
  createdByMemberId!: string | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'reviewed_by_member_id' })
  reviewedByMemberId!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'submitted_at' })
  submittedAt!: Date | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'reviewed_at' })
  reviewedAt!: Date | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt!: Date;

  @BelongsTo(() => Organization, { onDelete: 'CASCADE' })
  organization!: Organization;

  @BelongsTo(() => Customer, { onDelete: 'CASCADE' })
  customer!: Customer;

  @BelongsTo(() => DocumentFolder, {
    foreignKey: 'targetFolderId',
    onDelete: 'SET NULL',
  })
  targetFolder!: DocumentFolder | null;

  @BelongsTo(() => CustomerServiceFlow, {
    foreignKey: 'customerServiceFlowId',
    onDelete: 'SET NULL',
  })
  customerServiceFlow!: CustomerServiceFlow | null;

  @BelongsTo(() => CustomerServiceFlowStep, {
    foreignKey: 'customerServiceFlowStepId',
    onDelete: 'SET NULL',
  })
  customerServiceFlowStep!: CustomerServiceFlowStep | null;

  @BelongsTo(() => ServiceFlowStepDocument, {
    foreignKey: 'serviceFlowStepDocumentId',
    onDelete: 'SET NULL',
  })
  serviceFlowStepDocument!: ServiceFlowStepDocument | null;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'createdByMemberId',
    onDelete: 'SET NULL',
  })
  createdByMember!: OrganizationMember | null;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'reviewedByMemberId',
    onDelete: 'SET NULL',
  })
  reviewedByMember!: OrganizationMember | null;

  @HasMany(() => CustomerDocumentRequestFile, 'requestId')
  files!: CustomerDocumentRequestFile[];
}

export default CustomerDocumentRequest;
