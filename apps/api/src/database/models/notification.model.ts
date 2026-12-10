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
} from 'sequelize-typescript';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import { NotificationType } from '../enums/notification-type.enum';
import { NotificationSeverity } from '../enums/notification-severity.enum';

export interface NotificationAttributes {
  id: string;
  organizationId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  description: string;
  metadata?: Record<string, any> | null;
  messageKey?: string | null;
  messageParams?: Record<string, unknown> | null;
  dedupKey?: string | null;
  readAt?: Date | null;
  shouldSendEmail: boolean;
  sentAt?: Date | null;
  sentByMemberId?: string | null;
  isSystem: boolean;
  targetMemberId: string;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'notifications',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'notifications_organization_id_idx',
    },
    {
      fields: ['target_member_id'],
      name: 'notifications_target_member_id_idx',
    },
    {
      fields: ['target_member_id', 'read_at'],
      name: 'notifications_target_member_id_read_at_idx',
    },
    {
      fields: ['organization_id', 'created_at'],
      name: 'notifications_organization_id_created_at_idx',
    },
    {
      fields: ['created_at'],
      name: 'notifications_created_at_idx',
    },
    {
      fields: ['dedup_key'],
      name: 'notifications_dedup_key_unique',
      unique: true,
    },
  ],
})
export class Notification extends Model<NotificationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Organization)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_id',
  })
  organizationId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(...Object.values(NotificationType)),
  })
  type!: NotificationType;

  @AllowNull(false)
  @Default(NotificationSeverity.INFO)
  @Column({
    type: DataType.ENUM(...Object.values(NotificationSeverity)),
  })
  severity!: NotificationSeverity;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
    validate: {
      notEmpty: true,
      len: [1, 255],
    },
  })
  title!: string;

  @AllowNull(false)
  @Column({
    type: DataType.TEXT,
    validate: {
      notEmpty: true,
    },
  })
  description!: string;

  @AllowNull(true)
  @Column(DataType.JSONB)
  metadata?: Record<string, any> | null;

  /** Catalog key (`notifications.<name>`) the title/description came from. */
  @AllowNull(true)
  @Column({ type: DataType.STRING(255), field: 'message_key' })
  messageKey?: string | null;

  /** ICU params used with `messageKey`, so clients can re-render it. */
  @AllowNull(true)
  @Column({ type: DataType.JSONB, field: 'message_params' })
  messageParams?: Record<string, unknown> | null;

  /**
   * Identity of the event that created this notification (e.g.
   * `comment_mention:<commentId>:<memberId>`). Unique, so a redelivered
   * event cannot create (and email) the same notification twice.
   */
  @AllowNull(true)
  @Column({ type: DataType.STRING(255), field: 'dedup_key' })
  dedupKey?: string | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'read_at',
  })
  readAt?: Date | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'should_send_email',
  })
  shouldSendEmail!: boolean;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'sent_at',
  })
  sentAt?: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'sent_by_member_id',
  })
  sentByMemberId?: string | null;

  @AllowNull(false)
  @Default(false)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_system',
  })
  isSystem!: boolean;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'target_member_id',
  })
  targetMemberId!: string;

  @AllowNull(false)
  @Default(0)
  @Column({
    type: DataType.INTEGER,
    validate: {
      min: 0,
    },
  })
  priority!: number;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => OrganizationMember, 'targetMemberId')
  targetMember!: OrganizationMember;

  @BelongsTo(() => OrganizationMember, 'sentByMemberId')
  sentByMember!: OrganizationMember;
}

export default Notification;
