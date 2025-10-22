import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

export class ListNotificationsDto {
  @ApiPropertyOptional({
    description: 'Número da página',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro' })
  @Min(1, { message: 'A página deve ser maior ou igual a 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Número de itens por página',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro' })
  @Min(1, { message: 'O limite deve ser maior ou igual a 1' })
  @Max(100, { message: 'O limite deve ser menor ou igual a 100' })
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Filtrar por status de leitura',
    example: false,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean({ message: 'isRead deve ser um booleano' })
  isRead?: boolean;

  @ApiPropertyOptional({
    enum: NotificationSeverity,
    description: 'Filtrar por severidade',
    example: NotificationSeverity.INFO,
  })
  @IsOptional()
  @IsEnum(NotificationSeverity, { message: 'Severidade inválida' })
  severity?: NotificationSeverity;
}
