import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateSignerBiometricVerificationDto {
  @ApiProperty({
    description: 'ID da verificação biométrica aprovada',
    type: String,
    format: 'uuid',
  })
  @IsUUID('4', {
    message: 'validation.signing.biometricIdUuid',
  })
  @IsNotEmpty({ message: 'validation.signing.biometricIdRequired' })
  biometricVerificationId!: string;
}
