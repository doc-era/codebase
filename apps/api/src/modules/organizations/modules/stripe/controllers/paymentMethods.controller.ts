import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { IsString, IsNotEmpty, IsBoolean, IsOptional } from 'class-validator';
import { ListPaymentMethodsUseCase } from '../useCases/listPaymentMethods.useCase';
import { AddPaymentMethodUseCase } from '../useCases/addPaymentMethod.useCase';
import { SetDefaultPaymentMethodUseCase } from '../useCases/setDefaultPaymentMethod.useCase';
import { RemovePaymentMethodUseCase } from '../useCases/removePaymentMethod.useCase';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

export class AddPaymentMethodDto {
  @IsString()
  @IsNotEmpty()
  paymentMethodId!: string;

  @IsBoolean()
  @IsOptional()
  setAsDefault?: boolean;
}

@ApiTags('Organizations - Payment Methods')
@Controller('organizations/:orgId/subscription/payment-methods')
export class PaymentMethodsController {
  constructor(
    private readonly listPaymentMethodsUseCase: ListPaymentMethodsUseCase,
    private readonly addPaymentMethodUseCase: AddPaymentMethodUseCase,
    private readonly setDefaultPaymentMethodUseCase: SetDefaultPaymentMethodUseCase,
    private readonly removePaymentMethodUseCase: RemovePaymentMethodUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.view')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar métodos de pagamento',
    description: 'Lista todos os métodos de pagamento salvos no Stripe',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de métodos de pagamento',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura não encontrada',
  })
  async list(@Param('orgId') organizationId: string) {
    return this.listPaymentMethodsUseCase.execute({ organizationId });
  }

  @AllowWhenReadOnly('billing: payment methods')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Adicionar método de pagamento',
    description: 'Adiciona um novo método de pagamento ao cliente Stripe',
  })
  @ApiResponse({
    status: 201,
    description: 'Método de pagamento adicionado com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura não encontrada',
  })
  async add(
    @Param('orgId') organizationId: string,
    @Body() body: AddPaymentMethodDto,
  ) {
    return this.addPaymentMethodUseCase.execute({
      organizationId,
      paymentMethodId: body.paymentMethodId,
      setAsDefault: body.setAsDefault,
    });
  }

  @AllowWhenReadOnly('billing: payment methods')
  @Put(':pmId/set-default')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Definir método de pagamento padrão',
    description: 'Define um método de pagamento como padrão para o cliente',
  })
  @ApiResponse({
    status: 200,
    description: 'Método de pagamento definido como padrão',
  })
  @ApiResponse({
    status: 400,
    description: 'Método de pagamento não pertence ao cliente',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura ou método de pagamento não encontrado',
  })
  async setDefault(
    @Param('orgId') organizationId: string,
    @Param('pmId') paymentMethodId: string,
  ) {
    return this.setDefaultPaymentMethodUseCase.execute({
      organizationId,
      paymentMethodId,
    });
  }

  @AllowWhenReadOnly('billing: payment methods')
  @Delete(':pmId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @RequireOrgPermission('billing.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Remover método de pagamento',
    description: 'Remove um método de pagamento do cliente Stripe',
  })
  @ApiResponse({
    status: 200,
    description: 'Método de pagamento removido com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Não é possível remover o método de pagamento padrão ou único',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Assinatura ou método de pagamento não encontrado',
  })
  async remove(
    @Param('orgId') organizationId: string,
    @Param('pmId') paymentMethodId: string,
  ) {
    return this.removePaymentMethodUseCase.execute({
      organizationId,
      paymentMethodId,
    });
  }
}
