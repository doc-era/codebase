import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class GenerateVerificationTokenDto {
  @ApiProperty({
    description: 'Organization ID (optional, for internal members)',
    required: false,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiProperty({
    description: 'Context for verification (e.g., member_verification, signer_verification)',
    required: false,
    example: 'member_verification',
  })
  @IsOptional()
  @IsString()
  context?: string;
}

