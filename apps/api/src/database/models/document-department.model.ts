import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  ForeignKey,
  CreatedAt,
  AllowNull,
} from 'sequelize-typescript';
import Document from './document.model';
import OrganizationDepartment from './organization-department.model';

export interface DocumentDepartmentAttributes {
  documentId: string;
  departmentId: string;
  createdAt: Date;
}

@Table({
  tableName: 'document_departments',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['document_id'],
      name: 'document_departments_document_id_idx',
    },
    {
      fields: ['department_id'],
      name: 'document_departments_department_id_idx',
    },
  ],
})
export class DocumentDepartment extends Model<DocumentDepartmentAttributes> {
  @PrimaryKey
  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @PrimaryKey
  @ForeignKey(() => OrganizationDepartment)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'department_id',
  })
  departmentId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;
}

export default DocumentDepartment;
