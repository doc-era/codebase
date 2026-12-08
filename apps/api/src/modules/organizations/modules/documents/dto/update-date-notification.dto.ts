import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateDateNotificationDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Valor numérico da notificação',
  })
  @IsOptional()
  @IsInt({ message: 'Valor da notificação deve ser um número inteiro' })
  @Min(1, { message: 'Valor da notificação deve ser no mínimo 1' })
  notificationValue?: number;

  @ApiPropertyOptional({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsOptional()
  @IsEnum(['hours', 'days', 'months'], {
    message: 'Unidade de notificação deve ser "hours", "days" ou "months"',
  })
  notificationUnit?: 'hours' | 'days' | 'months';
}
