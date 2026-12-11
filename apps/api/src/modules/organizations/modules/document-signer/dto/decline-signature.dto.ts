import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeclineSignatureDto {
  @ApiProperty({
    description: 'Reason for declining the signature',
    example: 'Documento necessita revisão antes da assinatura',
  })
  @IsNotEmpty({ message: 'validation.signing.reasonRequired' })
  @IsString({ message: 'validation.signing.reasonString' })
  reason!: string;
}
