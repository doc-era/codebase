import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class InviteCustomerToPortalDto {
  @ApiProperty({
    description: 'Email que receberá o convite',
    example: 'cliente@empresa.com.br',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'validation.customers.emailInvalid' })
  @MaxLength(255, { message: 'validation.customers.emailMax' })
  email!: string;

  @ApiPropertyOptional({
    description: 'Nome do representante legal (obrigatório para CNPJ)',
    example: 'Maria da Silva',
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.representativeNameString' })
  @IsNotEmpty({ message: 'validation.customers.representativeNameEmpty' })
  @MaxLength(200, {
    message: 'validation.customers.representativeNameMax',
  })
  representativeName?: string;

  @ApiPropertyOptional({
    description: 'CPF do representante legal (obrigatório para CNPJ)',
    example: '529.982.247-25',
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.representativeCpfString' })
  @MaxLength(20, { message: 'validation.customers.representativeCpfInvalid' })
  representativeCpf?: string;
}
