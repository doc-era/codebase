import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsString, IsInt, Min, Max } from 'class-validator';
import { Transform } from 'class-transformer';
import { TaskType } from '../../../shared/enums/task-type.enum';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

export class GetTasksDto {
  @ApiProperty({
    description: 'Filtrar por status da tarefa',
    enum: TaskStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(TaskStatus, { message: 'Status inválido' })
  status?: TaskStatus;

  @ApiProperty({
    description: 'Filtrar por tipo da tarefa',
    enum: TaskType,
    required: false,
  })
  @IsOptional()
  @IsEnum(TaskType, { message: 'Tipo de tarefa inválido' })
  taskType?: TaskType;

  @ApiProperty({
    description: 'Filtrar por usuário que criou a tarefa',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'ID do usuário deve ser uma string' })
  createdBy?: string;

  @ApiProperty({
    description: 'Filtrar por worker que está processando a tarefa',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'ID do worker deve ser uma string' })
  workerId?: string;

  @ApiProperty({
    description: 'Número de resultados por página',
    example: 50,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsInt({ message: 'Limite deve ser um número inteiro' })
  @Min(1, { message: 'Limite deve ser maior ou igual a 1' })
  @Max(100, { message: 'Limite deve ser menor ou igual a 100' })
  limit?: number;

  @ApiProperty({
    description: 'Número de resultados para pular',
    example: 0,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsInt({ message: 'Offset deve ser um número inteiro' })
  @Min(0, { message: 'Offset deve ser maior ou igual a 0' })
  offset?: number;

  @ApiProperty({
    description: 'Campo para ordenação',
    enum: ['createdAt', 'scheduledAt', 'priority'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['createdAt', 'scheduledAt', 'priority'], {
    message: 'Campo de ordenação inválido',
  })
  orderBy?: 'createdAt' | 'scheduledAt' | 'priority';

  @ApiProperty({
    description: 'Direção da ordenação',
    enum: ['ASC', 'DESC'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['ASC', 'DESC'], { message: 'Direção de ordenação inválida' })
  orderDirection?: 'ASC' | 'DESC';
}
