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
    message: 'validation.notifications.typeInvalid',
  })
  @IsNotEmpty({ message: 'validation.notifications.typeRequired' })
  type!: NotificationType;

  @ApiPropertyOptional({
    enum: NotificationSeverity,
    description: 'Severidade da notificação',
    example: NotificationSeverity.INFO,
    default: NotificationSeverity.INFO,
  })
  @IsEnum(NotificationSeverity, {
    message: 'validation.notifications.severityInvalid',
  })
  @IsOptional()
  severity?: NotificationSeverity;

  @ApiProperty({
    description: 'Título da notificação',
    example: 'Novo documento carregado',
    maxLength: 255,
  })
  @IsString({ message: 'validation.notifications.titleString' })
  @IsNotEmpty({ message: 'validation.notifications.titleRequired' })
  @MaxLength(255, { message: 'validation.notifications.titleMax' })
  title!: string;

  @ApiProperty({
    description: 'Descrição da notificação',
    example: 'O documento "Contrato 2023" foi carregado com sucesso.',
  })
  @IsString({ message: 'validation.notifications.descriptionString' })
  @IsNotEmpty({ message: 'validation.notifications.descriptionRequired' })
  description!: string;

  @ApiPropertyOptional({
    description: 'Metadados adicionais em formato JSON',
    example: { documentId: '123e4567-e89b-12d3-a456-426614174000' },
  })
  @IsOptional()
  @IsObject({ message: 'validation.notifications.metadataObject' })
  metadata?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Se deve enviar email para o destinatário',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.notifications.shouldSendEmailBoolean' })
  shouldSendEmail?: boolean;

  @ApiPropertyOptional({
    description: 'Prioridade da notificação (maior = mais importante)',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'validation.notifications.priorityInt' })
  @Min(0, { message: 'validation.notifications.priorityMin' })
  priority?: number;

  @ApiProperty({
    description: 'ID do membro da organização que receberá a notificação',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'validation.notifications.targetMemberIdUuid' })
  @IsNotEmpty({ message: 'validation.notifications.targetMemberIdRequired' })
  targetMemberId!: string;
}
