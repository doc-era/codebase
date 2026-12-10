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
  @IsString({ message: 'Título deve ser um texto' })
  @MinLength(1, { message: 'Título não pode ser vazio' })
  @MaxLength(200, { message: 'Título deve ter no máximo 200 caracteres' })
  title?: string;

  @ApiPropertyOptional({ description: 'Instruções para o cliente' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Descrição deve ser um texto' })
  @MaxLength(2000, { message: 'Descrição deve ter no máximo 2000 caracteres' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Prazo (YYYY-MM-DD)',
    example: '2026-12-31',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Prazo deve estar no formato AAAA-MM-DD',
  })
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Pasta de destino (do cliente)' })
  @IsOptional()
  @IsUUID('all', { message: 'Pasta de destino inválida' })
  targetFolderId?: string;

  @ApiPropertyOptional({ description: 'Etapa do serviço do cliente' })
  @IsOptional()
  @IsUUID('all', { message: 'Etapa inválida' })
  customerServiceFlowStepId?: string;

  @ApiPropertyOptional({ description: 'Documento esperado da etapa' })
  @IsOptional()
  @IsUUID('all', { message: 'Documento esperado inválido' })
  serviceFlowStepDocumentId?: string;
}

export class ListDocumentRequestsQueryDto {
  @ApiPropertyOptional({
    enum: ['pending', 'submitted', 'accepted', 'cancelled'],
  })
  @IsOptional()
  @Matches(/^(pending|submitted|accepted|cancelled)$/, {
    message: 'Status inválido',
  })
  status?: string;
}
