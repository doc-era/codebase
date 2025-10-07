import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsString, IsInt, Min, Max } from 'class-validator';
import { Transform } from 'class-transformer';
import { ExecutionLogStatus } from '../../../shared/enums/execution-log-status.enum';

export class GetTaskLogsDto {
  @ApiProperty({
    description: 'Filtrar por ID da tarefa',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'ID da tarefa deve ser uma string' })
  taskId?: string;

  @ApiProperty({
    description: 'Filtrar por ID do worker',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'ID do worker deve ser uma string' })
  workerId?: string;

  @ApiProperty({
    description: 'Filtrar por status do log',
    enum: ExecutionLogStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(ExecutionLogStatus, { message: 'Status do log inválido' })
  status?: ExecutionLogStatus;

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
    enum: ['createdAt', 'executionTimeMs'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['createdAt', 'executionTimeMs'], {
    message: 'Campo de ordenação inválido',
  })
  orderBy?: 'createdAt' | 'executionTimeMs';

  @ApiProperty({
    description: 'Direção da ordenação',
    enum: ['ASC', 'DESC'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['ASC', 'DESC'], { message: 'Direção de ordenação inválida' })
  orderDirection?: 'ASC' | 'DESC';
}
