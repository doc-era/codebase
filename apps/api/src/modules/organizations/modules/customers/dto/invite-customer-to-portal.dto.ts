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
  @IsEmail({}, { message: 'Email deve ser um email válido' })
  @MaxLength(255, { message: 'Email deve ter no máximo 255 caracteres' })
  email!: string;

  @ApiPropertyOptional({
    description: 'Nome do representante legal (obrigatório para CNPJ)',
    example: 'Maria da Silva',
  })
  @IsOptional()
  @IsString({ message: 'Nome do representante deve ser um texto' })
  @IsNotEmpty({ message: 'Nome do representante não pode ser vazio' })
  @MaxLength(200, {
    message: 'Nome do representante deve ter no máximo 200 caracteres',
  })
  representativeName?: string;

  @ApiPropertyOptional({
    description: 'CPF do representante legal (obrigatório para CNPJ)',
    example: '529.982.247-25',
  })
  @IsOptional()
  @IsString({ message: 'CPF do representante deve ser um texto' })
  @MaxLength(20, { message: 'CPF do representante inválido' })
  representativeCpf?: string;
}
