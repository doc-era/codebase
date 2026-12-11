import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class InitiateApprovalWorkflowDto {
  @ApiProperty({
    description: 'ID da política de aprovação a ser usada',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'validation.workflows.policyIdUuid' })
  @IsNotEmpty({ message: 'validation.workflows.policyIdRequired' })
  policyId!: string;

  @ApiProperty({
    description: 'ID da versão do documento a ser aprovada',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID('4', { message: 'validation.signing.versionIdUuid' })
  @IsNotEmpty({ message: 'validation.signing.versionIdRequired' })
  documentVersionId!: string;
}
