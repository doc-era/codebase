import { IsString, Matches } from 'class-validator';

export class UpdateOrganizationSlugDto {
  @IsString({ message: 'validation.organizations.slugString' })
  @Matches(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, {
    message: 'validation.organizations.slugInvalid',
  })
  slug!: string;
}
