import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class InitiateApprovalWorkflowDto {
  @ApiProperty({
    description: 'ID da política de aprovação a ser usada',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'ID da política deve ser um UUID válido' })
  @IsNotEmpty({ message: 'ID da política é obrigatório' })
  policyId!: string;

  @ApiProperty({
    description: 'ID da versão do documento a ser aprovada',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID('4', { message: 'ID da versão do documento deve ser um UUID válido' })
  @IsNotEmpty({ message: 'ID da versão do documento é obrigatório' })
  documentVersionId!: string;
}
