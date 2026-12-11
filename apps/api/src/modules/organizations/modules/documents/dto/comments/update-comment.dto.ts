import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class UpdateCommentDto {
  @ApiProperty({
    description: 'Novo conteúdo do comentário em formato markdown',
    example: 'Conteúdo atualizado do comentário',
  })
  @IsString()
  @IsNotEmpty({ message: 'validation.documents.commentContentRequired' })
  content!: string;
}
