import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Response = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
}[];

@Injectable()
export class ListPermissionsUseCase implements IUseCase<void, Response> {
  constructor(
    @InjectModel(AdminPermission)
    private readonly permissionModel: typeof AdminPermission,
  ) {}

  public async execute(): Promise<Response> {
    const permissions = await this.permissionModel.findAll({
      order: [
        ['resource', 'ASC'],
        ['action', 'ASC'],
      ],
    });

    return permissions.map((permission) => ({
      id: permission.id,
      name: permission.name,
      description: permission.description,
      resource: permission.resource,
      action: permission.action,
    }));
  }
}
