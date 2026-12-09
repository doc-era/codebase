import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  BelongsToMany,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from './organization.model';
import { DocumentDocumentType } from './document-document-type.model';
import { ApprovalPolicy } from './approval-policy.model';
import { ApprovalPolicyDocumentType } from './approval-policy-document-type.model';

export interface DocumentTypeAttributes {
  id: string;
  organizationId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_types',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['organization_id', 'name'],
      name: 'document_types_organization_name_unique',
    },
  ],
})
export class DocumentType extends Model<DocumentTypeAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id!: string;

  @ForeignKey(() => Organization)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  organizationId!: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  name!: string;

  @CreatedAt
  createdAt!: Date;

  @UpdatedAt
  updatedAt!: Date;

  // Relations
  @BelongsTo(() => Organization)
  organization!: Organization;

  @HasMany(() => DocumentDocumentType)
  documentAssignments!: DocumentDocumentType[];

  @BelongsToMany(() => ApprovalPolicy, () => ApprovalPolicyDocumentType)
  approvalPolicies!: ApprovalPolicy[];
}
