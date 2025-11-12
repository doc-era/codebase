import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CancelSignatureRequestDto {
  @ApiProperty({
    description: 'Reason for cancelling the signature request',
    example: 'Nova versão do documento foi criada',
  })
  @IsNotEmpty({ message: 'Motivo é obrigatório' })
  @IsString({ message: 'Motivo deve ser uma string' })
  reason!: string;
}
