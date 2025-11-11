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
import DocumentDateNotification from './document-date-notification.model';
import DocumentDate from './document-date.model';
import User from './user.model';

export interface DocumentDateNotificationSentAttributes {
  id: string;
  documentDateNotificationId: string;
  documentDateId: string;
  sentToUserId: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_date_notification_sent',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['document_date_notification_id'],
      name: 'document_date_notification_sent_notification_id_idx',
    },
    {
      fields: ['document_date_id'],
      name: 'document_date_notification_sent_date_id_idx',
    },
  ],
})
export class DocumentDateNotificationSent extends Model<DocumentDateNotificationSentAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => DocumentDateNotification)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_date_notification_id',
  })
  documentDateNotificationId!: string;

  @ForeignKey(() => DocumentDate)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_date_id',
  })
  documentDateId!: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'sent_to_user_id',
  })
  sentToUserId!: string;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, field: 'sent_at' })
  sentAt!: Date;

  @CreatedAt
  @Column({ type: DataType.DATE })
  createdAt!: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE })
  updatedAt!: Date;

  // Associations
  @BelongsTo(() => DocumentDateNotification)
  documentDateNotification!: DocumentDateNotification;

  @BelongsTo(() => DocumentDate)
  documentDate!: DocumentDate;

  @BelongsTo(() => User, 'sentToUserId')
  sentToUser!: User;
}

export default DocumentDateNotificationSent;

