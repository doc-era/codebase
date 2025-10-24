import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ScheduleTaskUseCase } from '../useCases/schedule-task.useCase';
import { ScheduleTaskDto } from '../dtos/schedule-task.dto';
import { TaskType } from '../../../shared/enums/task-type.enum';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

@ApiTags('Tasks')
@Controller('tasks')
export class ScheduleTaskController {
  constructor(private readonly scheduleTaskUseCase: ScheduleTaskUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Agendar nova tarefa' })
  @ApiResponse({
    status: 201,
    description: 'Tarefa agendada com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', example: '123e4567-e89b-12d3-a456-426614174000' },
        taskType: {
          enum: Object.values(TaskType),
          example: TaskType.SOCIAL_MEDIA_POST,
        },
        status: {
          enum: Object.values(TaskStatus),
          example: TaskStatus.PENDING,
        },
        scheduledAt: {
          type: 'string',
          format: 'date-time',
          example: '2024-01-15T10:00:00.000Z',
        },
        priority: { type: 'number', example: 0 },
        maxRetries: { type: 'number', example: 3 },
        createdBy: {
          type: 'string',
          example: '123e4567-e89b-12d3-a456-426614174000',
        },
        createdAt: {
          type: 'string',
          format: 'date-time',
          example: '2024-01-15T09:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos',
  })
  async scheduleTask(@Body() scheduleTaskDto: ScheduleTaskDto) {
    const result = await this.scheduleTaskUseCase.execute({
      taskType: scheduleTaskDto.taskType,
      scheduledAt: new Date(scheduleTaskDto.scheduledAt),
      payload: scheduleTaskDto.payload,
      priority: scheduleTaskDto.priority,
      maxRetries: scheduleTaskDto.maxRetries,
      // createdBy: 'system', // TODO: Get from authenticated user
    });

    return result;
  }
}
