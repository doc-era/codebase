import { IsArray, IsUUID, ArrayNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePermissionSetPermissionsDto {
  @ApiProperty({
    description: 'IDs das permissões a serem associadas ao conjunto',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
    ],
    type: [String],
  })
  @IsArray({ message: 'permissionIds deve ser um array' })
  @ArrayNotEmpty({ message: 'Pelo menos uma permissão deve ser selecionada' })
  @IsUUID('4', {
    each: true,
    message: 'Cada ID de permissão deve ser um UUID válido',
  })
  permissionIds!: string[];
}
