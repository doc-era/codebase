import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Payment from '../../../../../database/models/payment.model';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import { ListPaymentsQueryDto } from '../dto/list-payments-query.dto';

@Injectable()
export class ListPaymentsUseCase {
  constructor(
    @InjectModel(Payment)
    private paymentModel: typeof Payment,
  ) {}

  async execute(query: ListPaymentsQueryDto) {
    const {
      page = 1,
      limit = 10,
      status,
      subscriptionId,
      paymentProvider,
    } = query;
    const offset = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (subscriptionId) {
      where.subscriptionId = subscriptionId;
    }

    if (paymentProvider) {
      where.paymentProvider = paymentProvider;
    }

    const { rows: payments, count: total } =
      await this.paymentModel.findAndCountAll({
        where,
        include: [
          {
            model: Subscription,
            include: [
              {
                model: Organization,
                attributes: ['id', 'name'],
              },
            ],
          },
        ],
        limit,
        offset,
        order: [['createdAt', 'DESC']],
      });

    return {
      data: payments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
