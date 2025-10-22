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
  @IsArray({ message: 'notificationIds deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada notificationId deve ser um UUID válido',
  })
  notificationIds?: string[];
}
