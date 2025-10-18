import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import Organization from '../../../../../database/models/organization.model';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateDepartmentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, name, description } = params;

    // Verificar se a organização existe
    const organization = await this.organizationModel.findByPk(organizationId);
    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    // Verificar se já existe um departamento com esse nome na organização
    const existingDepartment = await this.organizationDepartmentModel.findOne({
      where: {
        organizationId,
        name,
      },
    });

    if (existingDepartment) {
      throw new ConflictException(
        'Já existe um departamento com este nome nesta organização',
      );
    }

    // Criar o departamento
    const department = await this.organizationDepartmentModel.create({
      organizationId,
      name,
      description: description || null,
    });

    return {
      id: department.id,
      organizationId: department.organizationId,
      name: department.name,
      description: department.description,
      createdAt: department.createdAt,
      updatedAt: department.updatedAt,
    };
  }
}






