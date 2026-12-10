import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import {
  CreateCustomerTaskDto,
  ListCustomerTasksQueryDto,
} from '../../dto/portal/create-customer-task.dto';
import { UpdateCustomerTaskDto } from '../../dto/portal/update-customer-task.dto';
import { CreateCustomerTaskUseCase } from '../../useCases/portal/tasks/create-customer-task.useCase';
import { ListCustomerTasksUseCase } from '../../useCases/portal/tasks/list-customer-tasks.useCase';
import { UpdateCustomerTaskUseCase } from '../../useCases/portal/tasks/update-customer-task.useCase';
import { CancelCustomerTaskUseCase } from '../../useCases/portal/tasks/cancel-customer-task.useCase';
import { CompleteCustomerTaskUseCase } from '../../useCases/portal/tasks/complete-customer-task.useCase';
import { CustomerTaskStatus } from '../../../../../../database/models/customer-task.model';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/tasks')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CustomerTasksController {
  constructor(
    private readonly createUseCase: CreateCustomerTaskUseCase,
    private readonly listUseCase: ListCustomerTasksUseCase,
    private readonly updateUseCase: UpdateCustomerTaskUseCase,
    private readonly cancelUseCase: CancelCustomerTaskUseCase,
    private readonly completeUseCase: CompleteCustomerTaskUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Criar uma tarefa para o cliente no portal' })
  async create(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: CreateCustomerTaskDto,
    @Request() req: any,
  ) {
    return this.createUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
      ...body,
    });
  }

  @Get()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Listar as tarefas do cliente' })
  async list(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Query() query: ListCustomerTasksQueryDto,
  ) {
    return this.listUseCase.execute({
      organizationId,
      customerId,
      status: query.status as CustomerTaskStatus | undefined,
    });
  }

  @Patch(':taskId')
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Editar uma tarefa em aberto' })
  async update(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: UpdateCustomerTaskDto,
    @Request() req: any,
  ) {
    return this.updateUseCase.execute({
      organizationId,
      customerId,
      taskId,
      userId: req.user.id,
      ...body,
    });
  }

  @Post(':taskId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Cancelar uma tarefa em aberto (encerra a série)' })
  async cancel(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Request() req: any,
  ) {
    return this.cancelUseCase.execute({
      organizationId,
      customerId,
      taskId,
      userId: req.user.id,
    });
  }

  @Post(':taskId/complete')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Marcar uma tarefa em aberto como concluída' })
  async complete(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Request() req: any,
  ) {
    return this.completeUseCase.execute({
      organizationId,
      customerId,
      taskId,
      userId: req.user.id,
    });
  }
}
