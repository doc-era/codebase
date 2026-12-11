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
  @IsArray({ message: 'validation.workflows.roleIdsArray' })
  @ArrayMinSize(1, { message: 'validation.workflows.roleIdsMin' })
  @IsUUID('4', { each: true, message: 'validation.workflows.roleIdsInvalid' })
  roleIds!: string[];
}
