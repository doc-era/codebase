import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsArray,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApprovalPolicyTriggerType } from '../../../../../../database/models/approval-policy.model';

export class UpdateApprovalPolicyDto {
  @ApiProperty({
    description: 'Nome da política',
    example: 'Aprovação de Contratos',
    required: false,
  })
  @IsString({ message: 'validation.workflows.policyNameString' })
  @IsOptional()
  @MaxLength(255, {
    message: 'validation.workflows.policyNameMax',
  })
  name?: string;

  @ApiProperty({
    description: 'Descrição da política',
    example: 'Política para aprovação de contratos comerciais',
    required: false,
  })
  @IsString({ message: 'validation.documents.descriptionString' })
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Se a política está ativa',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({
    description: 'Tipo de gatilho',
    enum: ApprovalPolicyTriggerType,
    example: ApprovalPolicyTriggerType.MANUAL,
    required: false,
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
}
