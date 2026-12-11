import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import { isDefaultPermissionSetName } from '../constants/default-permission-sets';

type Params = {
  organizationId: string;
  permissionSetId: string;
};

type Response = {
  success: boolean;
};

@Injectable()
export class DeletePermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, permissionSetId } = params;

    // Find the permission set
    const permissionSet = await this.organizationPermissionSetModel.findOne({
      where: {
        id: permissionSetId,
        organizationId,
      },
      transaction,
    });

    if (!permissionSet) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.invitations.permissionSetNotFound',
      );
    }

    // Prevent deletion of default permission sets
    if (isDefaultPermissionSetName(permissionSet.name)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.organizations.permissionSets.cannotDeleteDefault',
        { name: permissionSet.name },
      );
    }

    // Soft delete (paranoid mode)
    await permissionSet.destroy({ transaction });

    return {
      success: true,
    };
  }
}
