import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  isActive?: boolean;
};

type AdminData = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  data: AdminData[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListAdminsUseCase implements IUseCase<Params, Response> {
  constructor(@InjectModel(Admin) private readonly adminModel: typeof Admin) {}

  public async execute(params: Params): Promise<Response> {
    console.log('AQUIIII');
    const {
      page = 1,
      limit = 10,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      isActive,
    } = params;

    // Build where clause
    const where: any = {};

    // Search filter (firstName, lastName, email)
    if (search && search.trim()) {
      where[Op.or] = [
        { firstName: { [Op.iLike]: `%${search}%` } },
        { lastName: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Status filter
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Build order clause
    const order: any = [[sortBy, sortOrder]];

    // Query with pagination
    const { rows, count } = await this.adminModel.findAndCountAll({
      where,
      order,
      limit,
      offset,
      attributes: { exclude: ['password'] },
    });

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((admin) => ({
        id: admin.id,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt,
        createdAt: admin.createdAt,
        updatedAt: admin.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total: count,
        totalPages,
      },
    };
  }
}
