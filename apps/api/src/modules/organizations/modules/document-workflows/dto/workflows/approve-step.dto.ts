import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class ApproveStepDto {
  @ApiProperty({
    description: 'Comentário opcional sobre a aprovação',
    example: 'Documento revisado e aprovado',
    required: false,
  })
  @IsString({ message: 'Comentário deve ser uma string' })
  @IsOptional()
  @MaxLength(5000, { message: 'Comentário deve ter no máximo 5000 caracteres' })
  comment?: string;
}
