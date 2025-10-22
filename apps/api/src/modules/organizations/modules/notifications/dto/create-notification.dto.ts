import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  MaxLength,
  IsUUID,
  IsObject,
} from 'class-validator';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

export class CreateNotificationDto {
  @ApiProperty({
    enum: NotificationType,
    description: 'Tipo da notificação',
    example: NotificationType.DOCUMENT_UPLOADED,
  })
  @IsEnum(NotificationType, {
    message: 'Tipo de notificação inválido',
  })
  @IsNotEmpty({ message: 'O tipo da notificação é obrigatório' })
  type!: NotificationType;

  @ApiPropertyOptional({
    enum: NotificationSeverity,
    description: 'Severidade da notificação',
    example: NotificationSeverity.INFO,
    default: NotificationSeverity.INFO,
  })
  @IsEnum(NotificationSeverity, {
    message: 'Severidade inválida',
  })
  @IsOptional()
  severity?: NotificationSeverity;

  @ApiProperty({
    description: 'Título da notificação',
    example: 'Novo documento carregado',
    maxLength: 255,
  })
  @IsString({ message: 'O título deve ser uma string' })
  @IsNotEmpty({ message: 'O título é obrigatório' })
  @MaxLength(255, { message: 'O título deve ter no máximo 255 caracteres' })
  title!: string;

  @ApiProperty({
    description: 'Descrição da notificação',
    example: 'O documento "Contrato 2023" foi carregado com sucesso.',
  })
  @IsString({ message: 'A descrição deve ser uma string' })
  @IsNotEmpty({ message: 'A descrição é obrigatória' })
  description!: string;

  @ApiPropertyOptional({
    description: 'Metadados adicionais em formato JSON',
    example: { documentId: '123e4567-e89b-12d3-a456-426614174000' },
  })
  @IsOptional()
  @IsObject({ message: 'Os metadados devem ser um objeto' })
  metadata?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Se deve enviar email para o destinatário',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'shouldSendEmail deve ser um booleano' })
  shouldSendEmail?: boolean;

  @ApiPropertyOptional({
    description: 'Prioridade da notificação (maior = mais importante)',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'A prioridade deve ser um número inteiro' })
  @Min(0, { message: 'A prioridade deve ser maior ou igual a 0' })
  priority?: number;

  @ApiProperty({
    description: 'ID do membro da organização que receberá a notificação',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'targetMemberId deve ser um UUID válido' })
  @IsNotEmpty({ message: 'O ID do destinatário é obrigatório' })
  targetMemberId!: string;
}
