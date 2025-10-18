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
  HasMany,
} from 'sequelize-typescript';
import Document from './document.model';
import User from './user.model';
import DocumentDateNotification from './document-date-notification.model';

export interface DocumentDateAttributes {
  id: string;
  documentId: string;
  label: string;
  date: Date;
  resolved: boolean;
  resolvedAt?: Date;
  resolvedByUserId?: string;
  resolutionNotes?: string;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_dates',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['document_id'],
      name: 'document_dates_document_id_idx',
    },
  ],
})
export class DocumentDate extends Model<DocumentDateAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => Document)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_id',
  })
  documentId!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  label!: string;

  @AllowNull(false)
  @Column({ type: DataType.DATEONLY })
  date!: Date;

  @Default(false)
  @AllowNull(false)
  @Column({ type: DataType.BOOLEAN })
  resolved!: boolean;

  @Column({
    type: DataType.DATE,
    field: 'resolved_at',
  })
  resolvedAt?: Date;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    field: 'resolved_by_user_id',
  })
  resolvedByUserId?: string;

  @Column({
    type: DataType.TEXT,
    field: 'resolution_notes',
  })
  resolutionNotes?: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'created_by_user_id',
  })
  createdByUserId!: string;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => Document)
  document!: Document;

  @BelongsTo(() => User, 'createdByUserId')
  createdBy!: User;

  @BelongsTo(() => User, 'resolvedByUserId')
  resolvedBy?: User;

  @HasMany(() => DocumentDateNotification)
  notifications!: DocumentDateNotification[];
}

export default DocumentDate;
