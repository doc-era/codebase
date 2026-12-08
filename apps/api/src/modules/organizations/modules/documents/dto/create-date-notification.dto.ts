import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, Min } from 'class-validator';

export class CreateDateNotificationDto {
  @ApiProperty({ example: 1, description: 'Valor numérico da notificação' })
  @IsInt({ message: 'Valor da notificação deve ser um número inteiro' })
  @Min(1, { message: 'Valor da notificação deve ser no mínimo 1' })
  @IsNotEmpty({ message: 'Valor da notificação é obrigatório' })
  notificationValue!: number;

  @ApiProperty({
    enum: ['hours', 'days', 'months'],
    example: 'days',
    description: 'Unidade de tempo da notificação',
  })
  @IsEnum(['hours', 'days', 'months'], {
    message: 'Unidade de notificação deve ser "hours", "days" ou "months"',
  })
  @IsNotEmpty({ message: 'Unidade de notificação é obrigatória' })
  notificationUnit!: 'hours' | 'days' | 'months';
}
