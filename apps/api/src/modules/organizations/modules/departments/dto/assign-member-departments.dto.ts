import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class AssignMemberDepartmentsDto {
  @ApiProperty({
    description: 'Array de IDs dos departamentos a serem atribuídos ao membro',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001',
    ],
    type: [String],
  })
  @IsArray({ message: 'IDs de departamentos deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada ID de departamento deve ser um UUID válido',
  })
  departmentIds!: string[];
}
