import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsNotEmpty,
  ValidateNested,
  IsNumber,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';

class AnnotationRectDto {
  @IsNumber()
  x!: number;

  @IsNumber()
  y!: number;

  @IsNumber()
  width!: number;

  @IsNumber()
  height!: number;
}

class PdfAnnotationDto {
  @IsNumber()
  page!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnnotationRectDto)
  rects!: AnnotationRectDto[];

  @IsString()
  text!: string;
}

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

  @ApiPropertyOptional({
    description: 'Anotação PDF com coordenadas de highlight',
    example: {
      page: 1,
      rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.01 }],
      text: 'Texto selecionado',
    },
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PdfAnnotationDto)
  annotation?: PdfAnnotationDto;
}
