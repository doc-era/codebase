import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Document } from './document.model';
import { DocumentType } from './document-type.model';
import { OrganizationMember } from './organization-member.model';

export interface DocumentDocumentTypeAttributes {
  id: string;
  documentId: string;
  documentTypeId: string;
  assignedAt: Date;
  assignedByMemberId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_document_types',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['document_id', 'document_type_id'],
      name: 'document_document_types_document_type_unique',
    },
  ],
})
export class DocumentDocumentType extends Model<DocumentDocumentTypeAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id!: string;

  @ForeignKey(() => Document)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  documentId!: string;

  @ForeignKey(() => DocumentType)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  documentTypeId!: string;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  assignedAt!: Date;

  @ForeignKey(() => OrganizationMember)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  assignedByMemberId!: string;

  @CreatedAt
  createdAt!: Date;

  @UpdatedAt
  updatedAt!: Date;

  // Relations
  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentType)
  documentType!: DocumentType;

  @BelongsTo(() => OrganizationMember)
  assignedByMember!: OrganizationMember;
}
