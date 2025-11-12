import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';

export class AssignRolesDto {
  @ApiProperty({
    description: 'IDs dos cargos a serem atribuídos',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
    ],
    type: [String],
  })
  @IsArray({ message: 'IDs de cargos deve ser um array' })
  @ArrayMinSize(1, { message: 'É necessário fornecer pelo menos um cargo' })
  @IsUUID('4', { each: true, message: 'IDs de cargos inválidos' })
  roleIds!: string[];
}
