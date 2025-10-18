import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

interface Params {
  organizationId: string;
}

export interface CheckSubscriptionAccessResponse {
  hasAccess: boolean;
  subscription: {
    status: SubscriptionStatus;
    canceledAt: Date | null;
    currentPeriodEnd: Date | null;
  };
  reason: 'trial' | 'active' | 'expired' | 'canceled' | 'past_due' | 'paused';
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
      throw new NotFoundException('Assinatura não encontrada');
    }

    // Determine if subscription has access
    const hasAccess =
      subscription.status === SubscriptionStatus.TRIAL ||
      subscription.status === SubscriptionStatus.ACTIVE;

    // Determine reason
    let reason: CheckSubscriptionAccessResponse['reason'];
    switch (subscription.status) {
      case SubscriptionStatus.TRIAL:
        reason = 'trial';
        break;
      case SubscriptionStatus.ACTIVE:
        reason = 'active';
        break;
      case SubscriptionStatus.CANCELED:
        reason = 'canceled';
        break;
      case SubscriptionStatus.PAST_DUE:
        reason = 'past_due';
        break;
      case SubscriptionStatus.PAUSED:
        reason = 'paused';
        break;
      default:
        reason = 'expired';
    }

    return {
      hasAccess,
      subscription: {
        status: subscription.status,
        canceledAt: subscription.canceledAt,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      reason,
    };
  }
}
