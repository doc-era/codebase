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
} from 'sequelize-typescript';
import CustomerServiceFlowStep from './customer-service-flow-step.model';
import ServiceFlowStepDocument from './service-flow-step-document.model';
import Document from './document.model';
import DocumentVersion from './document-version.model';

export interface CustomerServiceFlowStepDocumentAttributes {
  id: string;
  customerServiceFlowStepId: string;
  serviceFlowStepDocumentId: string;
  documentId: string;
  versionId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'customer_service_flow_step_documents',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['customer_service_flow_step_id'],
      name: 'customer_service_flow_step_documents_customer_service_flow_step_id_idx',
    },
    {
      fields: ['document_id'],
      name: 'customer_service_flow_step_documents_document_id_idx',
    },
    {
      fields: ['version_id'],
      name: 'customer_service_flow_step_documents_version_id_idx',
    },
  ],
})
export class CustomerServiceFlowStepDocument extends Model<CustomerServiceFlowStepDocumentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => CustomerServiceFlowStep)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'customer_service_flow_step_id',
  })
  customerServiceFlowStepId!: string;

  @ForeignKey(() => ServiceFlowStepDocument)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'service_flow_step_document_id',
  })
  serviceFlowStepDocumentId!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @ForeignKey(() => DocumentVersion)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'version_id',
  })
  versionId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => CustomerServiceFlowStep)
  customerServiceFlowStep!: CustomerServiceFlowStep;

  @BelongsTo(() => ServiceFlowStepDocument)
  serviceFlowStepDocument!: ServiceFlowStepDocument;

  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => DocumentVersion)
  version!: DocumentVersion;
}

export default CustomerServiceFlowStepDocument;
