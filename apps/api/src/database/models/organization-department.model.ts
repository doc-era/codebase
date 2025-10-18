import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  BelongsToMany,
} from 'sequelize-typescript';
import Organization from './organization.model';
import OrganizationMember from './organization-member.model';
import OrganizationMemberDepartment from './organization-member-department.model';

export interface OrganizationDepartmentAttributes {
  id: string;
  organizationId: string;
  name: string;
  description?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'organization_departments',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id', 'name'],
      name: 'organization_departments_org_name_unique',
    },
    {
      fields: ['organization_id'],
      name: 'organization_departments_organization_id_idx',
    },
  ],
})
export class OrganizationDepartment extends Model<OrganizationDepartmentAttributes> {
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
    type: DataType.STRING(100),
    validate: {
      len: [2, 100],
      notEmpty: true,
    },
  })
  name!: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  description?: string | null;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;

  @UpdatedAt
  @Column(DataType.DATE)
  updatedAt!: Date;

  @BelongsTo(() => Organization)
  organization!: Organization;

  @BelongsToMany(() => OrganizationMember, () => OrganizationMemberDepartment)
  members!: OrganizationMember[];
}

export default OrganizationDepartment;

