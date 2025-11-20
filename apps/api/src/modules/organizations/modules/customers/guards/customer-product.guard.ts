import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { CheckCustomerProductActiveUseCase } from '../useCases/check-customer-product-active.useCase';

@Injectable()
export class CustomerProductGuard implements CanActivate {
  constructor(
    private readonly checkCustomerProductActiveUseCase: CheckCustomerProductActiveUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const orgId = request.params?.orgId;

    if (!orgId) {
      throw new ForbiddenException('Organization ID não fornecido');
    }

    const isActive = await this.checkCustomerProductActiveUseCase.execute({
      organizationId: orgId,
    });

    if (!isActive) {
      throw new ForbiddenException(
        'O produto Gestão de Clientes não está ativo para esta organização. Entre em contato com o suporte para habilitar este recurso.',
      );
    }

    return true;
  }
}
