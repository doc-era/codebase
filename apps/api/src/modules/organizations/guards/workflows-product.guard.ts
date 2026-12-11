import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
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
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.orgIdMissing',
      );
    }

    const isActive = await this.checkWorkflowsProductActiveUseCase.execute({
      organizationId: orgId,
    });

    if (!isActive) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.workflowsProductInactive',
      );
    }

    return true;
  }
}
