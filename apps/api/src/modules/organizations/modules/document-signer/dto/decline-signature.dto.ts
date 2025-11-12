import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeclineSignatureDto {
  @ApiProperty({
    description: 'Reason for declining the signature',
    example: 'Documento necessita revisão antes da assinatura',
  })
  @IsNotEmpty({ message: 'Motivo é obrigatório' })
  @IsString({ message: 'Motivo deve ser uma string' })
  reason!: string;
}
