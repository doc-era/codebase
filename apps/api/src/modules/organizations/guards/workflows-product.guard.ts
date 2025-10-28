import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { CheckWorkflowsProductActiveUseCase } from '../modules/products/useCases/check-workflows-product-active.useCase';

@Injectable()
export class WorkflowsProductGuard implements CanActivate {
  constructor(
    private readonly checkWorkflowsProductActiveUseCase: CheckWorkflowsProductActiveUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const orgId = request.params?.orgId;

    if (!orgId) {
      throw new ForbiddenException('Organization ID não fornecido');
    }

    const isActive = await this.checkWorkflowsProductActiveUseCase.execute({
      organizationId: orgId,
    });

    if (!isActive) {
      throw new ForbiddenException(
        'O produto Workflows de Aprovação não está ativo para esta organização. Entre em contato com o suporte para habilitar este recurso.',
      );
    }

    return true;
  }
}
