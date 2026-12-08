import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * Public generation, for external signers. The verification is bound to the
 * signer that owns `signerToken`.
 */
export class GenerateVerificationTokenDto {
  @ApiProperty({
    description:
      'Access token of the external signer the verification is generated for',
  })
  @IsString()
  @IsNotEmpty()
  signerToken!: string;

  @ApiProperty({
    description: 'Free-form context label (not stored)',
    required: false,
    example: 'signer_verification',
  })
  @IsOptional()
  @IsString()
  context?: string;
}

/**
 * Authenticated generation, for organization members. The verification is
 * bound to the caller's membership in `organizationId`.
 */
export class GenerateMemberVerificationTokenDto {
  @ApiProperty({
    description: 'Organization the caller is a member of',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({
    description: 'Free-form context label (not stored)',
    required: false,
    example: 'member_verification',
  })
  @IsOptional()
  @IsString()
  context?: string;
}
