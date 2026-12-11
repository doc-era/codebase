import { IsString, IsNotEmpty, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateDocumentByHashDto {
  @ApiProperty({
    description:
      'SHA-256 hash of the document (visual hash displayed in the PDF)',
    example: 'c12071bafe5dfeefe119ff19104f83c27c7a5aa9e52b445b0ddb2e4d305a62cf',
    minLength: 64,
    maxLength: 64,
  })
  @IsString({ message: 'validation.signing.hashString' })
  @IsNotEmpty({ message: 'validation.signing.hashRequired' })
  @Length(64, 64, {
    message: 'validation.signing.hashLength',
  })
  hash!: string;
}
