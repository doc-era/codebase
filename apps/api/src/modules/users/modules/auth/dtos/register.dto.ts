import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsNotEmpty,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({
    description: 'Endereço de email do usuário',
    example: 'usuario@exemplo.com',
  })
  @IsEmail({}, { message: 'validation.auth.emailInvalid' })
  @IsNotEmpty({ message: 'validation.auth.emailRequired' })
  email!: string;

  @ApiProperty({
    description: 'Senha do usuário',
    example: 'SenhaSegura123!',
    minLength: 8,
  })
  @IsString({ message: 'validation.portal.auth.passwordString' })
  @IsNotEmpty({ message: 'validation.portal.auth.passwordRequired' })
  @MinLength(8, { message: 'validation.portal.auth.passwordMin' })
  @MaxLength(255, { message: 'validation.portal.auth.passwordMax' })
  password!: string;

  @ApiProperty({
    description: 'Nome do usuário',
    example: 'João',
  })
  @IsString({ message: 'validation.auth.firstNameString' })
  @IsNotEmpty({ message: 'validation.auth.firstNameRequired' })
  @MinLength(2, { message: 'validation.auth.firstNameMin' })
  @MaxLength(100, { message: 'validation.auth.firstNameMax' })
  firstName!: string;

  @ApiProperty({
    description: 'Sobrenome do usuário',
    example: 'Silva',
  })
  @IsString({ message: 'validation.auth.lastNameString' })
  @IsNotEmpty({ message: 'validation.auth.lastNameRequired' })
  @MinLength(2, { message: 'validation.auth.lastNameMin' })
  @MaxLength(100, { message: 'validation.auth.lastNameMax' })
  lastName!: string;

  @ApiPropertyOptional({
    description: 'Token de convite de organização',
    example: 'abc123def456',
  })
  @IsOptional()
  @IsString({ message: 'validation.auth.invitationTokenString' })
  invitationToken?: string;
}
