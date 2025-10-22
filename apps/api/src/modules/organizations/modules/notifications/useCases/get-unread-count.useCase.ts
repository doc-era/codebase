import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Notification from '../../../../../database/models/notification.model';

type Params = {
  organizationId: string;
  currentMemberId: string;
};

type Response = {
  count: number;
};

@Injectable()
export class GetUnreadCountUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, currentMemberId } = params;

    const count = await this.notificationModel.count({
      where: {
        organizationId,
        targetMemberId: currentMemberId,
        readAt: null,
      },
    });

    return {
      count,
    };
  }
}
