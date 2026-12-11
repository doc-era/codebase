import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, Min } from 'class-validator';

export class CreateDateNotificationDto {
  @ApiProperty({ example: 1, description: 'Valor numérico da notificação' })
  @IsInt({ message: 'validation.dates.notificationValueInt' })
  @Min(1, { message: 'validation.dates.notificationValueMin' })
  @IsNotEmpty({ message: 'validation.dates.notificationValueRequired' })
  notificationValue!: number;

  @ApiProperty({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsEnum(['hours', 'days', 'months'], {
    message: 'validation.dates.notificationUnitInvalid',
  })
  @IsNotEmpty({ message: 'validation.dates.notificationUnitRequired' })
  notificationUnit!: 'hours' | 'days' | 'months';
}
