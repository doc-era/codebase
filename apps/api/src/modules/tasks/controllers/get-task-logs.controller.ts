import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetTaskLogsUseCase } from '../useCases/get-task-logs.useCase';
import { GetTaskLogsDto } from '../dtos/get-task-logs.dto';

@ApiTags('Tasks')
@Controller('tasks')
export class GetTaskLogsController {
  constructor(private readonly getTaskLogsUseCase: GetTaskLogsUseCase) {}

  @Get('logs')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Listar logs de execução de tarefas' })
  @ApiResponse({
    status: 200,
    description: 'Lista de logs retornada com sucesso',
    schema: {
      type: 'object',
      properties: {
        logs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              taskId: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              workerId: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              status: { type: 'string', example: 'completed' },
              executionTimeMs: { type: 'number', example: 1500 },
              result: {
                type: 'object',
                example: { message: 'Task completed' },
              },
              error: { type: 'object', example: { message: 'Error message' } },
              createdAt: {
                type: 'string',
                format: 'date-time',
                example: '2024-01-15T09:00:00.000Z',
              },
            },
          },
        },
        total: { type: 'number', example: 100 },
        limit: { type: 'number', example: 50 },
        offset: { type: 'number', example: 0 },
      },
    },
  })
  async getTaskLogs(@Query() getTaskLogsDto: GetTaskLogsDto) {
    const result = await this.getTaskLogsUseCase.execute({
      taskId: getTaskLogsDto.taskId,
      workerId: getTaskLogsDto.workerId,
      status: getTaskLogsDto.status,
      limit: getTaskLogsDto.limit,
      offset: getTaskLogsDto.offset,
      orderBy: getTaskLogsDto.orderBy,
      orderDirection: getTaskLogsDto.orderDirection,
    });

    return result;
  }
}
