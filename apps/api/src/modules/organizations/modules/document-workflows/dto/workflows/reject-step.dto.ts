import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectStepDto {
  @ApiProperty({
    description: 'Comentário obrigatório explicando a rejeição',
    example: 'Documento precisa de revisão nos valores apresentados',
  })
  @IsString()
  @IsNotEmpty({ message: 'O comentário é obrigatório para rejeições' })
  @MaxLength(5000)
  comment!: string;
}
