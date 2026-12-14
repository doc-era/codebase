import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import { CheckCustomerProductActiveUseCase } from '../useCases/check-customer-product-active.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

@Injectable()
export class CustomerProductGuard implements CanActivate {
  constructor(
    private readonly checkCustomerProductActiveUseCase: CheckCustomerProductActiveUseCase,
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

    const isActive = await this.checkCustomerProductActiveUseCase.execute({
      organizationId: orgId,
    });

    if (!isActive) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.customers.productInactive',
      );
    }

    return true;
  }
}
