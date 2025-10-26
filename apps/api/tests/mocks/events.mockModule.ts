import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { createMock } from '@golevelup/ts-jest';
import { Global, Module } from '@nestjs/common';
import { PublishEventMessageUseCase } from '../../src/modules/events/useCases/publish.useCase';

// Create a valid mock module
@Global()
@Module({
  providers: [
    {
      provide: AmqpConnection,
      useValue: createMock<AmqpConnection>(),
    },
    PublishEventMessageUseCase,
  ],
  exports: [AmqpConnection, PublishEventMessageUseCase],
})
export class MockEventsModule {}
