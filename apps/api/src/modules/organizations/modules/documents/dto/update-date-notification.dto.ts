import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateDateNotificationDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Valor numérico da notificação',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  notificationValue?: number;

  @ApiPropertyOptional({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsOptional()
  @IsEnum(['hours', 'days', 'months'])
  notificationUnit?: 'hours' | 'days' | 'months';
}
