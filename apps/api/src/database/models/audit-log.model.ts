import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  ForeignKey,
  BelongsTo,
  AllowNull,
} from 'sequelize-typescript';
import Organization from './organization.model';
import User from './user.model';
import OrganizationMember from './organization-member.model';

export type AuditAction =
  | 'view'
  | 'download'
  | 'print'
  | 'edit'
  | 'delete'
  | 'create'
  | 'share'
  | 'approve'
  | 'reject'
  | 'delegate'
  | 'comment'
  | 'restore'
  | 'update_permissions'
  | 'invite'
  | 'remove';

export type ResourceType =
  | 'document'
  | 'folder'
  | 'user'
  | 'member'
  | 'policy'
  | 'approval'
  | 'comment'
  | 'department'
  | 'permission_set';

export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditLogAttributes {
  id: string;
  organizationId: string;
  userId: string | null;
  memberId: string | null;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId: string | null;
  metadata: {
    before?: any;
    after?: any;
    reason?: string;
    details?: any;
  };
  ipAddress: string | null;
  userAgent: string | null;
  geolocation: {
    country?: string;
    city?: string;
    lat?: number;
    lon?: number;
  } | null;
  severity: AuditSeverity;
  isSystemAction: boolean;
  createdAt: Date;
}

@Table({
  tableName: 'audit_logs',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      name: 'audit_logs_organization_id_idx',
      fields: ['organization_id'],
    },
    {
      name: 'audit_logs_user_id_idx',
      fields: ['user_id'],
    },
    {
      name: 'audit_logs_member_id_idx',
      fields: ['member_id'],
    },
    {
      name: 'audit_logs_action_idx',
      fields: ['action'],
    },
    {
      name: 'audit_logs_resource_type_idx',
      fields: ['resource_type'],
    },
    {
      name: 'audit_logs_resource_idx',
      fields: ['resource_type', 'resource_id'],
    },
    {
      name: 'audit_logs_severity_idx',
      fields: ['severity'],
    },
    {
      name: 'audit_logs_created_at_idx',
      fields: ['created_at'],
    },
    {
      name: 'audit_logs_org_created_idx',
      fields: ['organization_id', 'created_at'],
    },
    {
      name: 'audit_logs_org_member_idx',
      fields: ['organization_id', 'member_id', 'created_at'],
    },
    {
      name: 'audit_logs_org_action_idx',
      fields: ['organization_id', 'action', 'created_at'],
    },
  ],
})
export class AuditLog extends Model<AuditLogAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id: string;

  @ForeignKey(() => Organization)
  @Column({ field: 'organization_id', type: DataType.UUID })
  organizationId: string;

  @AllowNull
  @ForeignKey(() => User)
  @Column({ field: 'user_id', type: DataType.UUID })
  userId: string | null;

  @AllowNull
  @ForeignKey(() => OrganizationMember)
  @Column({ field: 'member_id', type: DataType.UUID })
  memberId: string | null;

  @Column({
    field: 'action',
    type: DataType.STRING(50),
  })
  action: AuditAction;

  @Column({
    field: 'resource_type',
    type: DataType.STRING(50),
  })
  resourceType: ResourceType;

  @AllowNull
  @Column({ field: 'resource_id', type: DataType.UUID })
  resourceId: string | null;

  @Column({ field: 'metadata', type: DataType.JSONB })
  metadata: {
    before?: any;
    after?: any;
    reason?: string;
    details?: any;
  };

  @AllowNull
  @Column({ field: 'ip_address', type: DataType.STRING(45) })
  ipAddress: string | null;

  @AllowNull
  @Column({ field: 'user_agent', type: DataType.TEXT })
  userAgent: string | null;

  @AllowNull
  @Column({ field: 'geolocation', type: DataType.JSONB })
  geolocation: {
    country?: string;
    city?: string;
    lat?: number;
    lon?: number;
  } | null;

  @Column({
    field: 'severity',
    type: DataType.ENUM('info', 'warning', 'critical'),
    defaultValue: 'info',
  })
  severity: AuditSeverity;

  @Column({
    field: 'is_system_action',
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  isSystemAction: boolean;

  @CreatedAt
  createdAt: Date;

  @BelongsTo(() => Organization)
  organization: Organization;

  @BelongsTo(() => User)
  user: User;

  @BelongsTo(() => OrganizationMember)
  member: OrganizationMember;
}

export default AuditLog;

