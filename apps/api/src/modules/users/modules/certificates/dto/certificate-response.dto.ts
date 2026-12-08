import { ApiProperty } from '@nestjs/swagger';
import { CertificateType } from '../../../../../database/models/user-certificate.model';

export class CertificateResponseDto {
  @ApiProperty({
    description: 'Certificate unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiProperty({
    description: 'Friendly name for the certificate',
    example: 'Meu Certificado e-CPF',
  })
  name!: string;

  @ApiProperty({
    description: 'Certificate type (A1, A3, or UNKNOWN)',
    example: CertificateType.A1,
    enum: CertificateType,
  })
  certificateType!: CertificateType;

  @ApiProperty({
    description: 'Subject name (certificate holder)',
    example:
      'CN=JOAO DA SILVA:12345678900, OU=AC LINK RFB v5, O=ICP-Brasil, C=BR',
  })
  subjectName!: string;

  @ApiProperty({
    description: 'Issuer name (certificate authority)',
    example: 'CN=AC LINK RFB v5, O=ICP-Brasil, C=BR',
  })
  issuerName!: string;

  @ApiProperty({
    description: 'Certificate validity start date',
    example: '2024-01-01T00:00:00.000Z',
  })
  validFrom!: Date;

  @ApiProperty({
    description: 'Certificate validity end date',
    example: '2025-01-01T00:00:00.000Z',
  })
  validUntil!: Date;

  @ApiProperty({
    description: 'Whether the certificate is currently valid (not expired)',
    example: true,
  })
  isValid!: boolean;

  @ApiProperty({
    description: 'Certificate serial number',
    example: '1234567890ABCDEF',
  })
  serialNumber!: string;

  @ApiProperty({
    description: 'Additional certificate metadata',
    example: {
      cpf: '12345678900',
      certificateType: 'e-CPF',
    },
  })
  metadata!: Record<string, any>;

  @ApiProperty({
    description: 'Certificate creation timestamp',
    example: '2024-11-01T22:00:00.000Z',
  })
  createdAt!: Date;
}
