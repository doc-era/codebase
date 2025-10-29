import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class ApproveStepDto {
  @ApiProperty({
    description: 'Comentário opcional sobre a aprovação',
    example: 'Documento revisado e aprovado',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  comment?: string;
}
