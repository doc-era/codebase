import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsArray, IsUUID } from 'class-validator';

export class MarkAsReadDto {
  @ApiPropertyOptional({
    description:
      'Array de IDs de notificações para marcar como lidas (para operações em lote)',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
    ],
  })
  @IsOptional()
  @IsArray({ message: 'validation.notifications.notificationIdsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.notifications.notificationIdUuid',
  })
  notificationIds?: string[];
}
