import {
  MessageHandlerErrorBehavior,
  RabbitMQModule,
} from '@golevelup/nestjs-rabbitmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DOCERA_EXCHANGES } from './exchanges';
import {
  DEAD_LETTER_EXCHANGE_CONFIG,
  deadLetterQueueConfigs,
} from './dead-letter';
import { PublishEventMessageUseCase } from './useCases/publish.useCase';
import { SequelizeModule } from '@nestjs/sequelize';
import OutboxEvent from '../../database/models/outbox-event.model';
import { OutboxRelayService } from './outbox/outbox-relay.service';
import { OutboxRelayScheduler } from './outbox/outbox-relay.scheduler';

@Global()
@Module({
  imports: [
    RabbitMQModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const rabbitMqUri = configService.get<string>('RABBITMQ_URI');
        const skipRabbitMq = configService.get<string>(
          'SKIP_RABBIT_MQ_CONNECTION',
        );

        if (!rabbitMqUri || skipRabbitMq === 'true') {
          return undefined;
        }

        return {
          exchanges: [...DOCERA_EXCHANGES, DEAD_LETTER_EXCHANGE_CONFIG],
          // One `<queue>.dlq` per DoceraSubscribe consumer
          queues: deadLetterQueueConfigs(),
          uri: rabbitMqUri,
          connectionInitOptions: { wait: false },
          // Fallback for subscribers without their own errorHandler: drop
          // the message instead of the library default (requeue forever).
          defaultSubscribeErrorBehavior: MessageHandlerErrorBehavior.NACK,
        };
      },
      inject: [ConfigService],
    }),
    SequelizeModule.forFeature([OutboxEvent]),
  ],
  providers: [
    PublishEventMessageUseCase,
    OutboxRelayService,
    OutboxRelayScheduler,
  ],
  exports: [PublishEventMessageUseCase, OutboxRelayService],
})
export class EventsModule {}
