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
import Customer from './customer.model';
import Document from './document.model';
import OrganizationMember from './organization-member.model';
import DocumentVersion from './document-version.model';
import SignedDocumentVersion from './signed-document-version.model';

export interface CustomerDocumentAttributes {
  id: string;
  customerId: string;
  documentId: string;
  linkedByMemberId: string;
  visibleInPortal?: boolean;
  portalVersionId?: string | null;
  portalSignedVersionId?: string | null;
  sharedAt?: Date | null;
  sharedByMemberId?: string | null;
  createdAt: Date;
}

@Table({
  tableName: 'customer_documents',
  timestamps: false,
  underscored: true,
  indexes: [
    {
      fields: ['customer_id'],
      name: 'customer_documents_customer_id_idx',
    },
    {
      fields: ['document_id'],
      name: 'customer_documents_document_id_idx',
    },
  ],
})
export class CustomerDocument extends Model<CustomerDocumentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'customer_id',
  })
  customerId!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'linked_by_member_id',
  })
  linkedByMemberId!: string;

  @AllowNull(false)
  @Default(false)
  @Column({ type: DataType.BOOLEAN, field: 'visible_in_portal' })
  visibleInPortal!: boolean;

  /** Version the client sees (pinned at share time, never "latest"). */
  @ForeignKey(() => DocumentVersion)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'portal_version_id' })
  portalVersionId!: string | null;

  /** Signed copy the client sees once the request they signed completes. */
  @ForeignKey(() => SignedDocumentVersion)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'portal_signed_version_id' })
  portalSignedVersionId!: string | null;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'shared_at' })
  sharedAt!: Date | null;

  @ForeignKey(() => OrganizationMember)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'shared_by_member_id' })
  sharedByMemberId!: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;

  // Associations
  @BelongsTo(() => Customer)
  customer!: Customer;

  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => OrganizationMember, 'linkedByMemberId')
  linkedByMember!: OrganizationMember;

  @BelongsTo(() => DocumentVersion, {
    foreignKey: 'portalVersionId',
    onDelete: 'SET NULL',
  })
  portalVersion!: DocumentVersion | null;

  @BelongsTo(() => SignedDocumentVersion, {
    foreignKey: 'portalSignedVersionId',
    onDelete: 'SET NULL',
  })
  portalSignedVersion!: SignedDocumentVersion | null;

  @BelongsTo(() => OrganizationMember, {
    foreignKey: 'sharedByMemberId',
    onDelete: 'SET NULL',
  })
  sharedByMember!: OrganizationMember | null;
}

export default CustomerDocument;
