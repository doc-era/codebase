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
import DocumentDate from './document-date.model';
import User from './user.model';

export type NotificationUnit = 'hours' | 'days' | 'months';

export interface DocumentDateNotificationAttributes {
  id: string;
  documentDateId: string;
  notificationValue: number;
  notificationUnit: NotificationUnit;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

@Table({
  tableName: 'document_date_notifications',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['document_date_id'],
      name: 'document_date_notifications_document_date_id_idx',
    },
  ],
})
export class DocumentDateNotification extends Model<DocumentDateNotificationAttributes> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @ForeignKey(() => DocumentDate)
  @AllowNull(false)
  @Column({
    type: DataType.UUID,
    field: 'document_date_id',
  })
  documentDateId!: string;

  @AllowNull(false)
  @Column({ type: DataType.INTEGER })
  notificationValue!: number;

  @AllowNull(false)
  @Column({ type: DataType.ENUM('hours', 'days', 'months') })
  notificationUnit!: NotificationUnit;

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
  @BelongsTo(() => DocumentDate)
  documentDate!: DocumentDate;

  @BelongsTo(() => User, 'createdByUserId')
  createdBy!: User;
}

export default DocumentDateNotification;
