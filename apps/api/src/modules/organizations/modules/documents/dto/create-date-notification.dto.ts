import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, Min } from 'class-validator';

export class CreateDateNotificationDto {
  @ApiProperty({ example: 1, description: 'Valor numérico da notificação' })
  @IsInt()
  @Min(1)
  @IsNotEmpty()
  notificationValue!: number;

  @ApiProperty({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsEnum(['hours', 'days', 'months'])
  @IsNotEmpty()
  notificationUnit!: 'hours' | 'days' | 'months';
}
