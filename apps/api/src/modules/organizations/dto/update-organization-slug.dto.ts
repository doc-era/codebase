import { IsString, Matches } from 'class-validator';

export class UpdateOrganizationSlugDto {
  @IsString({ message: 'Endereço deve ser uma string' })
  @Matches(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, {
    message: 'Endereço inválido',
  })
  slug!: string;
}
