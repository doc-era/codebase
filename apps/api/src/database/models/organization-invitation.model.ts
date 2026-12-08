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
import User from './user.model';
import OrganizationPermissionSet from './organization-permission-set.model';

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const invitationExpiryFromNow = () =>
  new Date(Date.now() + INVITATION_TTL_MS);

export enum InvitationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  CANCELLED = 'cancelled',
}

export interface OrganizationInvitationAttributes {
  id: string;
  organizationId: string;
  email: string;
  invitedBy: string;
  permissionSetId: string;
  token: string;
  status: InvitationStatus;
  acceptedAt: Date | null;
  cancelledAt: Date | null;
  cancelledBy: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_invitations',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['email'],
      name: 'organization_invitations_email_idx',
    },
    {
      fields: ['organization_id'],
      name: 'organization_invitations_organization_id_idx',
    },
    {
      fields: ['status'],
      name: 'organization_invitations_status_idx',
    },
    {
      unique: true,
      fields: ['token'],
      name: 'organization_invitations_token_idx',
    },
    {
      fields: ['organization_id', 'email', 'status'],
      name: 'organization_invitations_org_email_status_idx',
    },
  ],
})
export class OrganizationInvitation extends Model<OrganizationInvitationAttributes> {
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
  @Column({
    type: DataType.STRING(255),
  })
  email!: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'invited_by',
  })
  invitedBy!: string;

  @ForeignKey(() => OrganizationPermissionSet)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'permission_set_id',
  })
  permissionSetId!: string;

  @AllowNull(false)
  @Column({
    type: DataType.STRING(255),
  })
  token!: string;

  @AllowNull(false)
  @Default(InvitationStatus.PENDING)
  @Column({
    type: DataType.ENUM(...Object.values(InvitationStatus)),
  })
  status!: InvitationStatus;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'accepted_at',
  })
  acceptedAt!: Date | null;

  @AllowNull(true)
  @Column({
    type: DataType.DATE,
    field: 'cancelled_at',
  })
  cancelledAt!: Date | null;

  @ForeignKey(() => User)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'cancelled_by',
  })
  cancelledBy!: string | null;

  @AllowNull(false)
  @Default(invitationExpiryFromNow)
  @Column({
    type: DataType.DATE,
    field: 'expires_at',
  })
  expiresAt!: Date;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => User, 'invited_by')
  inviter!: User;

  @BelongsTo(() => User, 'cancelled_by')
  canceller!: User | null;

  @BelongsTo(() => OrganizationPermissionSet)
  permissionSet!: OrganizationPermissionSet;
}

export default OrganizationInvitation;
