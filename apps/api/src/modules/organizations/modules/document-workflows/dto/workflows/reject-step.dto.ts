import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectStepDto {
  @ApiProperty({
    description: 'Comentário obrigatório explicando a rejeição',
    example: 'Documento precisa de revisão nos valores apresentados',
  })
  @IsString({ message: 'validation.workflows.commentString' })
  @IsNotEmpty({ message: 'validation.workflows.commentRequiredToReject' })
  @MaxLength(5000, { message: 'validation.workflows.commentMax' })
  comment!: string;
}
