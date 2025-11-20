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

export interface CustomerDocumentAttributes {
  id: string;
  customerId: string;
  documentId: string;
  linkedByMemberId: string;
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
    {
      unique: true,
      fields: ['customer_id', 'document_id'],
      name: 'customer_documents_customer_document_unique',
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
}

export default CustomerDocument;

