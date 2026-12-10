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
  DefaultScope,
  Scopes,
} from 'sequelize-typescript';
import { Op } from 'sequelize';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import ServiceFlowStep from './service-flow-step.model';

export interface ServiceFlowAttributes {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  folderTemplate?: string[];
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'service_flows',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['organization_id'],
      name: 'service_flows_organization_id_idx',
    },
    {
      fields: ['is_active'],
      name: 'service_flows_is_active_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'service_flows_deleted_at_idx',
    },
    {
      fields: ['created_by_member_id'],
      name: 'service_flows_created_by_member_id_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null },
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
}))
export class ServiceFlow extends Model<ServiceFlowAttributes> {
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
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

  @AllowNull(false)
  @Column({ type: DataType.JSONB, field: 'folder_template', defaultValue: [] })
  folderTemplate!: string[];

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_member_id',
  })
  createdByMemberId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'deleted_at' })
  deletedAt!: Date | null;

  // Associations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsTo(() => OrganizationMember, 'createdByMemberId')
  createdByMember!: OrganizationMember;

  @HasMany(() => ServiceFlowStep)
  steps!: ServiceFlowStep[];
}

export default ServiceFlow;
