import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  AllowNull,
} from 'sequelize-typescript';
import Organization from './organization.model';
import User from './user.model';
import OrganizationMember from './organization-member.model';

export type SecurityAlertType =
  | 'mass_download'
  | 'unusual_access'
  | 'failed_attempts'
  | 'suspicious_location'
  | 'privilege_escalation';

export type SecurityAlertSeverity = 'low' | 'medium' | 'high';

export interface SecurityAlertAttributes {
  id: string;
  organizationId: string;
  userId: string | null;
  memberId: string | null;
  alertType: SecurityAlertType;
  description: string;
  descriptionKey?: string | null;
  descriptionParams?: Record<string, unknown> | null;
  severity: SecurityAlertSeverity;
  metadata: {
    count?: number;
    threshold?: number;
    timeWindow?: string;
    ipAddresses?: string[];
    locations?: string[];
    resourceIds?: string[];
    details?: any;
  };
  resolvedAt: Date | null;
  resolvedByMemberId: string | null;
  resolutionNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'security_alerts',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      name: 'security_alerts_organization_id_idx',
      fields: ['organization_id'],
    },
    {
      name: 'security_alerts_user_id_idx',
      fields: ['user_id'],
    },
    {
      name: 'security_alerts_member_id_idx',
      fields: ['member_id'],
    },
    {
      name: 'security_alerts_alert_type_idx',
      fields: ['alert_type'],
    },
    {
      name: 'security_alerts_severity_idx',
      fields: ['severity'],
    },
    {
      name: 'security_alerts_resolved_idx',
      fields: ['resolved_at'],
    },
    {
      name: 'security_alerts_org_resolved_idx',
      fields: ['organization_id', 'resolved_at'],
    },
    {
      name: 'security_alerts_org_severity_idx',
      fields: ['organization_id', 'severity', 'resolved_at'],
    },
    {
      name: 'security_alerts_created_at_idx',
      fields: ['created_at'],
    },
  ],
})
export class SecurityAlert extends Model<SecurityAlertAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id: string;

  @ForeignKey(() => Organization)
  @Column({ field: 'organization_id', type: DataType.UUID, allowNull: false })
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
    field: 'alert_type',
    type: DataType.ENUM(
      'mass_download',
      'unusual_access',
      'failed_attempts',
      'suspicious_location',
      'privilege_escalation',
    ),
    allowNull: false,
  })
  alertType: SecurityAlertType;

  @Column({ field: 'description', type: DataType.TEXT, allowNull: false })
  description: string;

  /** Catalog key (`audit.alerts.*`) the description was rendered from. */
  @AllowNull
  @Column({ field: 'description_key', type: DataType.STRING(255) })
  descriptionKey: string | null;

  /** ICU params used with `descriptionKey`, so clients can re-render it. */
  @AllowNull
  @Column({ field: 'description_params', type: DataType.JSONB })
  descriptionParams: Record<string, unknown> | null;

  @Column({
    field: 'severity',
    type: DataType.ENUM('low', 'medium', 'high'),
    defaultValue: 'medium',
  })
  severity: SecurityAlertSeverity;

  @Column({ field: 'metadata', type: DataType.JSONB })
  metadata: {
    count?: number;
    threshold?: number;
    timeWindow?: string;
    ipAddresses?: string[];
    locations?: string[];
    resourceIds?: string[];
    details?: any;
  };

  @AllowNull
  @Column({ field: 'resolved_at', type: DataType.DATE })
  resolvedAt: Date | null;

  @AllowNull
  @ForeignKey(() => OrganizationMember)
  @Column({ field: 'resolved_by_member_id', type: DataType.UUID })
  resolvedByMemberId: string | null;

  @AllowNull
  @Column({ field: 'resolution_notes', type: DataType.TEXT })
  resolutionNotes: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @BelongsTo(() => Organization)
  organization: Organization;

  @BelongsTo(() => User)
  user: User;

  @BelongsTo(() => OrganizationMember)
  member: OrganizationMember;

  @BelongsTo(() => OrganizationMember, 'resolvedByMemberId')
  resolvedBy: OrganizationMember;
}

export default SecurityAlert;
