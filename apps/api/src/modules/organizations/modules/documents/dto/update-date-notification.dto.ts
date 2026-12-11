import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateDateNotificationDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Valor numérico da notificação',
  })
  @IsOptional()
  @IsInt({ message: 'validation.dates.notificationValueInt' })
  @Min(1, { message: 'validation.dates.notificationValueMin' })
  notificationValue?: number;

  @ApiPropertyOptional({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsOptional()
  @IsEnum(['hours', 'days', 'months'], {
    message: 'validation.dates.notificationUnitInvalid',
  })
  notificationUnit?: 'hours' | 'days' | 'months';
}
