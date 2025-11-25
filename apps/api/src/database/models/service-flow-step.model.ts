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
import ServiceFlow from './service-flow.model';
import OrganizationMember from './organization-member.model';
import ServiceFlowStepDocument from './service-flow-step-document.model';
import ServiceFlowStepDependency from './service-flow-step-dependency.model';

export interface ServiceFlowStepAttributes {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  createdByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

@Table({
  tableName: 'service_flow_steps',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['service_flow_id'],
      name: 'service_flow_steps_service_flow_id_idx',
    },
    {
      fields: ['lexorank'],
      name: 'service_flow_steps_lexorank_idx',
    },
    {
      fields: ['is_active'],
      name: 'service_flow_steps_is_active_idx',
    },
    {
      fields: ['deleted_at'],
      name: 'service_flow_steps_deleted_at_idx',
    },
    {
      fields: ['created_by_member_id'],
      name: 'service_flow_steps_created_by_member_id_idx',
    },
  ],
})
@DefaultScope(() => ({
  where: { deletedAt: null },
  order: [['lexorank', 'ASC']],
}))
@Scopes(() => ({
  withDeleted: {},
  onlyDeleted: {
    where: { deletedAt: { [Op.ne]: null } },
  },
}))
export class ServiceFlowStep extends Model<ServiceFlowStepAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => ServiceFlow)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'service_flow_id',
  })
  serviceFlowId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  name!: string;

  @AllowNull(true)
  @Column({ type: DataType.TEXT })
  description!: string | null;

  @AllowNull(false)
  @Column({ type: DataType.STRING(50) })
  lexorank!: string;

  @AllowNull(false)
  @Default(true)
  @Column({
    type: DataType.BOOLEAN,
    field: 'is_active',
  })
  isActive!: boolean;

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
  @BelongsTo(() => ServiceFlow)
  serviceFlow!: ServiceFlow;

  @BelongsTo(() => OrganizationMember, 'createdByMemberId')
  createdByMember!: OrganizationMember;

  @HasMany(() => ServiceFlowStepDocument)
  documents!: ServiceFlowStepDocument[];

  @HasMany(() => ServiceFlowStepDependency, 'stepId')
  dependencies!: ServiceFlowStepDependency[];

  @HasMany(() => ServiceFlowStepDependency, 'dependsOnStepId')
  dependents!: ServiceFlowStepDependency[];
}

export default ServiceFlowStep;
