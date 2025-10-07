import { Controller, Post, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CancelTaskUseCase } from '../useCases/cancel-task.useCase';
import { TaskStatus } from '../../../shared/enums/task-status.enum';

@ApiTags('Tasks')
@Controller('tasks')
export class CancelTaskController {
  constructor(private readonly cancelTaskUseCase: CancelTaskUseCase) {}

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancelar tarefa' })
  @ApiResponse({
    status: 200,
    description: 'Tarefa cancelada com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', example: '123e4567-e89b-12d3-a456-426614174000' },
        status: {
          enum: Object.values(TaskStatus),
          example: TaskStatus.CANCELLED,
        },
        cancelledAt: {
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
    description: 'Não é possível cancelar a tarefa',
  })
  async cancelTask(@Param('id') taskId: string) {
    const result = await this.cancelTaskUseCase.execute({ taskId });
    return result;
  }
}
