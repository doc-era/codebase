import { RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DOCERA_EXCHANGES } from './exchanges';
import { PublishEventMessageUseCase } from './useCases/publish.useCase';

@Global()
@Module({
  imports: [
    RabbitMQModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const rabbitMqUri = configService.get<string>('RABBITMQ_URI');

        if (!rabbitMqUri) {
          return undefined;
        }

        return {
          exchanges: DOCERA_EXCHANGES,
          uri: rabbitMqUri,
          connectionInitOptions: { wait: false },
        };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [PublishEventMessageUseCase],
  exports: [PublishEventMessageUseCase],
})
export class EventsModule {}
