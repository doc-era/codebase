import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class UpdateMemberBiometricVerificationDto {
  @ApiProperty({
    description: 'ID da verificação biométrica aprovada',
    type: String,
    format: 'uuid',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', {
    message: 'validation.signing.biometricIdUuid',
  })
  @IsNotEmpty({ message: 'validation.signing.biometricIdRequired' })
  biometricVerificationId!: string;
}
