import { IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePermissionSetAdminsDto {
  @ApiProperty({
    description:
      'IDs dos administradores a serem associados ao conjunto (pode ser vazio)',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
    ],
    type: [String],
  })
  @IsArray({ message: 'adminIds deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada ID de administrador deve ser um UUID válido',
  })
  adminIds!: string[];
}
