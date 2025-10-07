import { Controller, Post, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RetryTaskUseCase } from '../useCases/retry-task.useCase';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

@ApiTags('Tasks')
@Controller('tasks')
export class RetryTaskController {
  constructor(private readonly retryTaskUseCase: RetryTaskUseCase) {}

  @Post(':id/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reprocessar tarefa falhada' })
  @ApiResponse({
    status: 200,
    description: 'Tarefa agendada para reprocessamento',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', example: '123e4567-e89b-12d3-a456-426614174000' },
        status: {
          enum: Object.values(TaskStatus),
          example: TaskStatus.PENDING,
        },
        retryCount: { type: 'number', example: 1 },
        maxRetries: { type: 'number', example: 3 },
        scheduledAt: {
          type: 'string',
          format: 'date-time',
          example: '2024-01-15T10:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Tarefa não encontrada',
  })
  @ApiResponse({
    status: 400,
    description: 'Não é possível reprocessar a tarefa',
  })
  async retryTask(@Param('id') taskId: string) {
    const result = await this.retryTaskUseCase.execute({ taskId });
    return result;
  }
}
