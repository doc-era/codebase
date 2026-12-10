import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PortalRoute } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { GetPortalSession } from '../auth/get-portal-session.decorator';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { ListPortalTasksUseCase } from './list-portal-tasks.useCase';
import { CompletePortalTaskUseCase } from './complete-portal-task.useCase';

@ApiTags('Portal')
@PortalRoute()
@UseGuards(PortalAuthGuard)
@Controller('portal/tasks')
export class PortalTasksController {
  constructor(
    private readonly listUseCase: ListPortalTasksUseCase,
    private readonly completeUseCase: CompletePortalTaskUseCase,
  ) {}

  @Get()
  list(@GetPortalSession() session: PortalSession) {
    return this.listUseCase.execute({ session });
  }

  @Post(':taskId/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @GetPortalSession() session: PortalSession,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
  ) {
    return this.completeUseCase.execute({ session, taskId });
  }
}
