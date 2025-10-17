import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Admin } from '../../../../../database/models/admin.model';

type Params = {
  adminId: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ProfileUseCase implements IUseCase<Params, Response> {
  constructor(@InjectModel(Admin) private readonly adminModel: typeof Admin) {}

  public async execute(params: Params): Promise<Response> {
    const { adminId } = params;

    const admin = await this.adminModel.findByPk(adminId);

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      isActive: admin.isActive,
      lastLoginAt: admin.lastLoginAt,
      createdAt: admin.createdAt,
      updatedAt: admin.updatedAt,
    };
  }
}
