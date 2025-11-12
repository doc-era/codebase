import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateSignerBiometricVerificationDto {
  @ApiProperty({
    description: 'ID da verificação biométrica aprovada',
    type: String,
    format: 'uuid',
  })
  @IsUUID('4', {
    message: 'ID de verificação biométrica deve ser um UUID válido',
  })
  @IsNotEmpty({ message: 'ID de verificação biométrica é obrigatório' })
  biometricVerificationId!: string;
}
