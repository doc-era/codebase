import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, IsNotEmpty } from 'class-validator';

export class CreateCommentDto {
  @ApiProperty({
    description: 'Conteúdo do comentário em formato markdown',
    example:
      'Este documento precisa de revisão na seção 3. @[João Silva](member-uuid-here)',
  })
  @IsString()
  @IsNotEmpty({ message: 'O conteúdo do comentário é obrigatório' })
  content!: string;

  @ApiPropertyOptional({
    description:
      'ID da versão específica do documento para vincular o comentário',
    example: 'uuid-v4',
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID da versão deve ser um UUID válido' })
  documentVersionId?: string;

  @ApiPropertyOptional({
    description: 'ID do comentário pai para criar uma resposta (thread)',
    example: 'uuid-v4',
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID do comentário pai deve ser um UUID válido' })
  parentCommentId?: string;
}

