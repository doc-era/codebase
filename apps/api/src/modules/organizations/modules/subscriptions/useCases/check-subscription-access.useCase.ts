import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import {
  evaluateSubscriptionAccess,
  SubscriptionAccessReason,
} from '../subscription-access';
import { AppException } from '../../../../../shared/i18n/app.exception';

interface Params {
  organizationId: string;
}

export interface CheckSubscriptionAccessResponse {
  hasAccess: boolean;
  subscription: {
    status: SubscriptionStatus;
    canceledAt: Date | null;
    currentPeriodEnd: Date | null;
    trialEndsAt: Date | null;
  };
  /**
   * `expired`: the free trial is over (status is still `trial`). Without
   * access the organization is read-only (see OrganizationPermissionsGuard).
   */
  reason: SubscriptionAccessReason;
}

@Injectable()
export class CheckSubscriptionAccessUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<CheckSubscriptionAccessResponse> {
    const { organizationId } = params;

    // Find subscription for organization
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.notFound',
      );
    }

    const { hasAccess, reason } = evaluateSubscriptionAccess(subscription);

    return {
      hasAccess,
      subscription: {
        status: subscription.status,
        canceledAt: subscription.canceledAt,
        currentPeriodEnd: subscription.currentPeriodEnd,
        trialEndsAt: subscription.trialEndsAt,
      },
      reason,
    };
  }
}
