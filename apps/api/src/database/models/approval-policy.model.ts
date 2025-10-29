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
  BelongsToMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import ApprovalPolicyStep from './approval-policy-step.model';
import { DocumentType } from './document-type.model';
import { ApprovalPolicyDocumentType } from './approval-policy-document-type.model';

export enum ApprovalPolicyTriggerType {
  MANUAL = 'manual',
  AUTO_ON_UPLOAD = 'auto_on_upload',
}

export interface ApprovalPolicyAttributes {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: ApprovalPolicyTriggerType;
  documentTypes: string[] | null;
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'approval_policies',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'approval_policies_organization_id_idx',
    },
    {
      fields: ['is_active'],
      name: 'approval_policies_is_active_idx',
    },
    {
      fields: ['created_by_member_id'],
      name: 'approval_policies_created_by_idx',
    },
  ],
})
export class ApprovalPolicy extends Model<ApprovalPolicyAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId!: string;

  @AllowNull(false)
  @Column(DataType.STRING)
  name!: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  description!: string | null;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(false)
  @Default(ApprovalPolicyTriggerType.MANUAL)
  @Column({
    type: DataType.ENUM(...Object.values(ApprovalPolicyTriggerType)),
    field: 'trigger_type',
  })
  triggerType!: ApprovalPolicyTriggerType;

  @AllowNull(true)
  @Column({
    type: DataType.JSONB,
    field: 'document_types',
  })
  documentTypes!: string[] | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_member_id',
  })
  createdByMemberId!: string;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt!: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt!: Date;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => OrganizationMember, 'createdByMemberId')
  createdBy!: OrganizationMember;

  @HasMany(() => ApprovalPolicyStep)
  steps!: ApprovalPolicyStep[];

  @BelongsToMany(() => DocumentType, () => ApprovalPolicyDocumentType)
  documentTypesRelation!: DocumentType[];
}

export default ApprovalPolicy;
