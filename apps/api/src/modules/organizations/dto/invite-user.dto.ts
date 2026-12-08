import { IsEmail, IsNotEmpty, IsUUID } from 'class-validator';

export class InviteUserDto {
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  email!: string;

  @IsUUID('4', {
    message: 'ID do conjunto de permissões deve ser um UUID válido',
  })
  @IsNotEmpty({ message: 'ID do conjunto de permissões é obrigatório' })
  permissionSetId!: string;
}
