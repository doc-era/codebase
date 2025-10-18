import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Payment from '../../../../../database/models/payment.model';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';

@Injectable()
export class GetPaymentUseCase {
  constructor(
    @InjectModel(Payment)
    private paymentModel: typeof Payment,
  ) {}

  async execute(paymentId: string): Promise<Payment> {
    const payment = await this.paymentModel.findByPk(paymentId, {
      include: [
        {
          model: Subscription,
          include: [
            {
              model: Organization,
              attributes: ['id', 'name', 'isActive'],
            },
          ],
        },
      ],
    });

    if (!payment) {
      throw new NotFoundException('Pagamento não encontrado');
    }

    return payment;
  }
}
