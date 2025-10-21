import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  AllowNull,
  CreatedAt,
  ForeignKey,
} from 'sequelize-typescript';
import OrganizationMember from './organization-member.model';
import OrganizationDepartment from './organization-department.model';

export interface OrganizationMemberDepartmentAttributes {
  id: string;
  organizationMemberId: string;
  departmentId: string;
  createdAt: Date;
}

@Table({
  tableName: 'organization_member_departments',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_member_id', 'department_id'],
      name: 'organization_member_departments_member_dept_unique',
    },
    {
      fields: ['organization_member_id'],
      name: 'organization_member_departments_member_id_idx',
    },
    {
      fields: ['department_id'],
      name: 'organization_member_departments_dept_id_idx',
    },
  ],
})
export class OrganizationMemberDepartment extends Model<OrganizationMemberDepartmentAttributes> {
  @PrimaryKey
  @Column({ type: DataType.UUID, defaultValue: DataType.UUIDV4 })
  id!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'organization_member_id',
  })
  organizationMemberId!: string;

  @ForeignKey(() => OrganizationDepartment)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'department_id',
  })
  departmentId!: string;

  @CreatedAt
  @Column(DataType.DATE)
  createdAt!: Date;
}

export default OrganizationMemberDepartment;






