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
import DocumentFolder from './document-folder.model';
import OrganizationDepartment from './organization-department.model';

export interface DocumentFolderDepartmentAttributes {
  documentFolderId: string;
  departmentId: string;
  createdAt: Date;
}

@Table({
  tableName: 'document_folder_departments',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['document_folder_id'],
      name: 'document_folder_departments_folder_id_idx',
    },
    {
      fields: ['department_id'],
      name: 'document_folder_departments_department_id_idx',
    },
  ],
})
export class DocumentFolderDepartment extends Model<DocumentFolderDepartmentAttributes> {
  @PrimaryKey
  @ForeignKey(() => DocumentFolder)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_folder_id',
  })
  documentFolderId!: string;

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

export default DocumentFolderDepartment;
