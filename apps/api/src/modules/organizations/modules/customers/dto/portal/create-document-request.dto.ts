import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateDocumentRequestDto {
  @ApiPropertyOptional({
    description:
      'Título da solicitação (obrigatório, a menos que um documento esperado da etapa seja informado)',
    example: 'Comprovante de residência',
  })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'validation.customers.titleString' })
  @MinLength(1, { message: 'validation.customers.titleEmpty' })
  @MaxLength(200, { message: 'validation.customers.titleMax200' })
  title?: string;

  @ApiPropertyOptional({ description: 'Instruções para o cliente' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'validation.customers.descriptionString' })
  @MaxLength(2000, { message: 'validation.customers.descriptionMax2000' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Prazo (YYYY-MM-DD)',
    example: '2026-12-31',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'validation.customers.dueDateFormat',
  })
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Pasta de destino (do cliente)' })
  @IsOptional()
  @IsUUID('all', { message: 'validation.customers.targetFolderInvalid' })
  targetFolderId?: string;

  @ApiPropertyOptional({ description: 'Etapa do serviço do cliente' })
  @IsOptional()
  @IsUUID('all', { message: 'validation.customers.stepInvalid' })
  customerServiceFlowStepId?: string;

  @ApiPropertyOptional({ description: 'Documento esperado da etapa' })
  @IsOptional()
  @IsUUID('all', { message: 'validation.customers.expectedDocumentInvalid' })
  serviceFlowStepDocumentId?: string;
}

export class ListDocumentRequestsQueryDto {
  @ApiPropertyOptional({
    enum: ['pending', 'submitted', 'accepted', 'cancelled'],
  })
  @IsOptional()
  @Matches(/^(pending|submitted|accepted|cancelled)$/, {
    message: 'validation.customers.statusInvalid',
  })
  status?: string;
}
