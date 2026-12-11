import { IsEmail, IsNotEmpty, IsUUID } from 'class-validator';

export class InviteUserDto {
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  email!: string;

  @IsUUID('4', {
    message: 'validation.auth.permissionSetIdUuid',
  })
  @IsNotEmpty({ message: 'validation.auth.permissionSetIdRequired' })
  permissionSetId!: string;
}
