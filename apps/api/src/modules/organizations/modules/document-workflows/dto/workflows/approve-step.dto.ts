import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class ApproveStepDto {
  @ApiProperty({
    description: 'Comentário opcional sobre a aprovação',
    example: 'Documento revisado e aprovado',
    required: false,
  })
  @IsString({ message: 'validation.workflows.commentString' })
  @IsOptional()
  @MaxLength(5000, { message: 'validation.workflows.commentMax' })
  comment?: string;
}
