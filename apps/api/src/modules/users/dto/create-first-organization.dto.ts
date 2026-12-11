import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateFirstOrganizationDto {
  @ApiProperty({
    description: 'Nome da organização',
    example: 'Escritório Silva',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'validation.organizations.nameString' })
  @IsNotEmpty({ message: 'validation.organizations.nameRequired' })
  @MinLength(2, { message: 'validation.organizations.nameMin' })
  @MaxLength(100, { message: 'validation.organizations.nameMax' })
  name!: string;
}
