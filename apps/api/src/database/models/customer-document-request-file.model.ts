import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  AllowNull,
  CreatedAt,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import CustomerDocumentRequest from './customer-document-request.model';
import Document from './document.model';
import DocumentVersion from './document-version.model';

export interface CustomerDocumentRequestFileAttributes {
  id: string;
  requestId: string;
  documentId: string;
  versionId: string;
  createdAt: Date;
}

/** A document (and its uploaded version) created by a request submission. */
@Table({
  tableName: 'customer_document_request_files',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      fields: ['request_id'],
      name: 'customer_document_request_files_request_id_idx',
    },
    {
      fields: ['document_id'],
      name: 'customer_document_request_files_document_id_idx',
    },
  ],
})
export class CustomerDocumentRequestFile extends Model<CustomerDocumentRequestFileAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => CustomerDocumentRequest)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'request_id' })
  requestId!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'document_id' })
  documentId!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'version_id' })
  versionId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  @BelongsTo(() => CustomerDocumentRequest, {
    foreignKey: 'requestId',
    onDelete: 'CASCADE',
  })
  request!: CustomerDocumentRequest;

  @BelongsTo(() => Document, { foreignKey: 'documentId', onDelete: 'CASCADE' })
  document!: Document;

  @BelongsTo(() => DocumentVersion, {
    foreignKey: 'versionId',
    onDelete: 'CASCADE',
  })
  version!: DocumentVersion;
}

export default CustomerDocumentRequestFile;
