import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetTasksUseCase } from '../useCases/get-tasks.useCase';
import { GetTasksDto } from '../dtos/get-tasks.dto';

@ApiTags('Tasks')
@Controller('tasks')
export class GetTasksController {
  constructor(private readonly getTasksUseCase: GetTasksUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Listar tarefas' })
  @ApiResponse({
    status: 200,
    description: 'Lista de tarefas retornada com sucesso',
    schema: {
      type: 'object',
      properties: {
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              taskType: { type: 'string', example: 'social_media_post' },
              status: { type: 'string', example: 'pending' },
              priority: { type: 'number', example: 0 },
              scheduledAt: {
                type: 'string',
                format: 'date-time',
                example: '2024-01-15T10:00:00.000Z',
              },
              payload: { type: 'object', example: { message: 'Hello World' } },
              retryCount: { type: 'number', example: 0 },
              maxRetries: { type: 'number', example: 3 },
              workerId: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              startedAt: {
                type: 'string',
                format: 'date-time',
                example: '2024-01-15T10:00:00.000Z',
              },
              completedAt: {
                type: 'string',
                format: 'date-time',
                example: '2024-01-15T10:00:00.000Z',
              },
              errorMessage: { type: 'string', example: 'Error message' },
              createdBy: {
                type: 'string',
                example: '123e4567-e89b-12d3-a456-426614174000',
              },
              createdAt: {
                type: 'string',
                format: 'date-time',
                example: '2024-01-15T09:00:00.000Z',
              },
              updatedAt: {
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
  async getTasks(@Query() getTasksDto: GetTasksDto) {
    const result = await this.getTasksUseCase.execute({
      status: getTasksDto.status,
      taskType: getTasksDto.taskType,
      createdBy: getTasksDto.createdBy,
      workerId: getTasksDto.workerId,
      limit: getTasksDto.limit,
      offset: getTasksDto.offset,
      orderBy: getTasksDto.orderBy,
      orderDirection: getTasksDto.orderDirection,
    });

    return result;
  }
}
