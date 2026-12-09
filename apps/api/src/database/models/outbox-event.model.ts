import {
  AllowNull,
  Column,
  CreatedAt,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';

export interface OutboxEventAttributes {
  id: string;
  exchange: string;
  routingKey: string;
  payload: unknown;
  headers: Record<string, unknown> | null;
  attempts: number;
  lastError: string | null;
  availableAt: Date;
  publishedAt: Date | null;
  createdAt: Date;
}

export type OutboxEventCreationAttributes = Pick<
  OutboxEventAttributes,
  'exchange' | 'routingKey' | 'payload'
> &
  Partial<Pick<OutboxEventAttributes, 'headers' | 'availableAt'>>;

/**
 * Transactional outbox: an event to publish to RabbitMQ, written in the same
 * transaction as the business change that caused it. OutboxRelayService
 * publishes it after commit and marks `publishedAt`. See "Event Publishing"
 * in documentation/api/useCases.md.
 */
@Table({
  tableName: 'outbox_events',
  timestamps: true,
  updatedAt: false,
  underscored: true,
  indexes: [
    {
      name: 'outbox_events_unpublished_idx',
      fields: ['available_at', 'created_at'],
      where: { published_at: null },
    },
    {
      name: 'outbox_events_published_at_idx',
      fields: ['published_at'],
    },
  ],
})
export class OutboxEvent extends Model<
  OutboxEventAttributes,
  OutboxEventCreationAttributes
> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID })
  id!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255) })
  exchange!: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255), field: 'routing_key' })
  routingKey!: string;

  @AllowNull(false)
  @Column({ type: DataType.JSONB })
  payload!: unknown;

  @AllowNull(true)
  @Column({ type: DataType.JSONB })
  headers!: Record<string, unknown> | null;

  @AllowNull(false)
  @Default(0)
  @Column({ type: DataType.INTEGER })
  attempts!: number;

  @AllowNull(true)
  @Column({ type: DataType.TEXT, field: 'last_error' })
  lastError!: string | null;

  @AllowNull(false)
  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, field: 'available_at' })
  availableAt!: Date;

  @AllowNull(true)
  @Column({ type: DataType.DATE, field: 'published_at' })
  publishedAt!: Date | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt!: Date;
}

export default OutboxEvent;
