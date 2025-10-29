import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsArray,
  IsEnum,
  ArrayMinSize,
  ValidateNested,
  IsBoolean,
  IsNumber,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApprovalPolicyTriggerType } from '../../../../../../database/models/approval-policy.model';

export class PolicyStepDto {
  @ApiProperty({
    description: 'Nome da etapa',
    example: 'Aprovação Jurídica',
  })
  @IsString()
  @IsNotEmpty({ message: 'Nome da etapa é obrigatório' })
  @MaxLength(255)
  stepName!: string;

  @ApiProperty({
    description: 'IDs dos cargos que podem aprovar nesta etapa',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'É necessário pelo menos um cargo aprovador' })
  @IsUUID('4', { each: true, message: 'IDs de cargos inválidos' })
  approverRoleIds!: string[];

  @ApiProperty({
    description: 'Se a etapa é obrigatória',
    example: true,
    required: false,
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  isRequired?: boolean;

  @ApiProperty({
    description: 'Prazo SLA em horas',
    example: 48,
    required: false,
  })
  @IsNumber()
  @IsOptional()
  slaHours?: number;
}

export class CreateApprovalPolicyDto {
  @ApiProperty({
    description: 'Nome da política',
    example: 'Aprovação de Contratos',
  })
  @IsString()
  @IsNotEmpty({ message: 'Nome da política é obrigatório' })
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description: 'Descrição da política',
    example: 'Política para aprovação de contratos comerciais',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Tipo de gatilho',
    enum: ApprovalPolicyTriggerType,
    example: ApprovalPolicyTriggerType.MANUAL,
    required: false,
    default: ApprovalPolicyTriggerType.MANUAL,
  })
  @IsEnum(ApprovalPolicyTriggerType)
  @IsOptional()
  triggerType?: ApprovalPolicyTriggerType;

  @ApiProperty({
    description: 'IDs dos tipos de documentos que ativam esta política',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
    required: false,
  })
  @IsArray()
  @IsUUID('4', { each: true, message: 'IDs de tipos de documentos inválidos' })
  @IsOptional()
  documentTypeIds?: string[];

  @ApiProperty({
    description: 'Etapas da política',
    type: [PolicyStepDto],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'É necessário pelo menos uma etapa' })
  @ValidateNested({ each: true })
  @Type(() => PolicyStepDto)
  steps!: PolicyStepDto[];
}
