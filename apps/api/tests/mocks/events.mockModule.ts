import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { createMock } from '@golevelup/ts-jest';
import { Global, Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import OutboxEvent from '../../src/database/models/outbox-event.model';
import { PublishEventMessageUseCase } from '../../src/modules/events/useCases/publish.useCase';
import { OutboxRelayService } from '../../src/modules/events/outbox/outbox-relay.service';

// RabbitMQ mocked at the AmqpConnection boundary; publishers still write the
// outbox (test DB) and publish through the real OutboxRelayService.
@Global()
@Module({
  // Also used in place of EventsModule inside AppModule specs
  imports: [SequelizeModule.forFeature([OutboxEvent])],
  providers: [
    {
      provide: AmqpConnection,
      useValue: createMock<AmqpConnection>(),
    },
    PublishEventMessageUseCase,
    OutboxRelayService,
  ],
  exports: [AmqpConnection, PublishEventMessageUseCase, OutboxRelayService],
})
export class MockEventsModule {}
