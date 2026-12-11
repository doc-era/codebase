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
  @IsString({ message: 'validation.workflows.stepNameString' })
  @IsNotEmpty({ message: 'validation.workflows.stepNameRequired' })
  @MaxLength(255, {
    message: 'validation.workflows.stepNameMax',
  })
  stepName!: string;

  @ApiProperty({
    description: 'IDs dos cargos que podem aprovar nesta etapa',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
  })
  @IsArray({ message: 'validation.workflows.approverRoleIdsArray' })
  @ArrayMinSize(1, { message: 'validation.workflows.approverRoleIdsMin' })
  @IsUUID('4', { each: true, message: 'validation.workflows.roleIdsInvalid' })
  approverRoleIds!: string[];

  @ApiProperty({
    description: 'Se a etapa é obrigatória',
    example: true,
    required: false,
    default: true,
  })
  @IsBoolean({ message: 'validation.workflows.isRequiredBoolean' })
  @IsOptional()
  isRequired?: boolean;

  @ApiProperty({
    description: 'Prazo SLA em horas',
    example: 48,
    required: false,
  })
  @IsNumber({}, { message: 'validation.workflows.slaHoursNumber' })
  @IsOptional()
  slaHours?: number;
}

export class CreateApprovalPolicyDto {
  @ApiProperty({
    description: 'Nome da política',
    example: 'Aprovação de Contratos',
  })
  @IsString({ message: 'validation.workflows.policyNameString' })
  @IsNotEmpty({ message: 'validation.workflows.policyNameRequired' })
  @MaxLength(255, {
    message: 'validation.workflows.policyNameMax',
  })
  name!: string;

  @ApiProperty({
    description: 'Descrição da política',
    example: 'Política para aprovação de contratos comerciais',
    required: false,
  })
  @IsString({ message: 'validation.documents.descriptionString' })
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Tipo de gatilho',
    enum: ApprovalPolicyTriggerType,
    example: ApprovalPolicyTriggerType.MANUAL,
    required: false,
    default: ApprovalPolicyTriggerType.MANUAL,
  })
  @IsEnum(ApprovalPolicyTriggerType, {
    message: 'validation.workflows.triggerTypeInvalid',
  })
  @IsOptional()
  triggerType?: ApprovalPolicyTriggerType;

  @ApiProperty({
    description: 'IDs dos tipos de documentos que ativam esta política',
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    type: [String],
    required: false,
  })
  @IsArray({ message: 'validation.workflows.documentTypeIdsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.workflows.documentTypeIdsInvalid',
  })
  @IsOptional()
  documentTypeIds?: string[];

  @ApiProperty({
    description: 'Etapas da política',
    type: [PolicyStepDto],
  })
  @IsArray({ message: 'validation.workflows.stepsArray' })
  @ArrayMinSize(1, { message: 'validation.workflows.stepsMin' })
  @ValidateNested({ each: true })
  @Type(() => PolicyStepDto)
  steps!: PolicyStepDto[];
}
