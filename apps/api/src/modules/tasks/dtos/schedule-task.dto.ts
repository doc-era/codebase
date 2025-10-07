import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsDateString,
  IsObject,
  IsOptional,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { TaskType } from '../../../shared/enums/task-type.enum';

export class ScheduleTaskDto {
  @ApiProperty({
    description: 'Tipo da tarefa',
    enum: TaskType,
    example: TaskType.SOCIAL_MEDIA_POST,
  })
  @IsEnum(TaskType, { message: 'Tipo de tarefa inválido' })
  taskType: TaskType;

  @ApiProperty({
    description: 'Data e hora para execução da tarefa',
    example: '2024-01-15T10:00:00.000Z',
  })
  @IsDateString({}, { message: 'Data de agendamento deve ser uma data válida' })
  scheduledAt: string;

  @ApiProperty({
    description: 'Dados da tarefa (payload)',
    example: { message: 'Hello World', platform: 'twitter' },
  })
  @IsObject({ message: 'Payload deve ser um objeto' })
  payload: any;

  @ApiProperty({
    description: 'Prioridade da tarefa (maior número = maior prioridade)',
    example: 0,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Prioridade deve ser um número inteiro' })
  @Min(-100, { message: 'Prioridade deve ser maior ou igual a -100' })
  @Max(100, { message: 'Prioridade deve ser menor ou igual a 100' })
  priority?: number;

  @ApiProperty({
    description: 'Número máximo de tentativas em caso de falha',
    example: 3,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Máximo de tentativas deve ser um número inteiro' })
  @Min(0, { message: 'Máximo de tentativas deve ser maior ou igual a 0' })
  @Max(10, { message: 'Máximo de tentativas deve ser menor ou igual a 10' })
  maxRetries?: number;
}
