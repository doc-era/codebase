import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import Product from '../../../../../database/models/product.model';
import { ListSubscriptionsQueryDto } from '../dto/list-subscriptions-query.dto';

@Injectable()
export class ListSubscriptionsUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(query: ListSubscriptionsQueryDto) {
    const { page = 1, limit = 10, search, status, paymentProvider } = query;
    const offset = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (paymentProvider) {
      where.paymentProvider = paymentProvider;
    }

    const organizationWhere: any = {};
    if (search) {
      organizationWhere.name = {
        [Op.iLike]: `%${search}%`,
      };
    }

    const { rows: subscriptions, count: total } =
      await this.subscriptionModel.findAndCountAll({
        where,
        include: [
          {
            model: Organization,
            attributes: ['id', 'name', 'isActive'],
            where: Object.keys(organizationWhere).length
              ? organizationWhere
              : undefined,
          },
          {
            model: Product,
            through: {
              where: { removedAt: null },
              attributes: ['id', 'quantity', 'addedAt'],
            },
          },
        ],
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        distinct: true,
      });

    return {
      data: subscriptions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
