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
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiProperty({
    description: 'Descrição da política',
    example: 'Política para aprovação de contratos comerciais',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Se a política está ativa',
    example: true,
    required: false,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({
    description: 'Tipo de gatilho',
    enum: ApprovalPolicyTriggerType,
    example: ApprovalPolicyTriggerType.MANUAL,
    required: false,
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
}
