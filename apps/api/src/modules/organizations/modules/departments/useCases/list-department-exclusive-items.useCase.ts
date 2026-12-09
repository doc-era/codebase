import { Injectable } from '@nestjs/common';
import { QueryTypes, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  organizationId: string;
  departmentId: string;
};

export type DepartmentExclusiveItem = {
  type: 'document' | 'folder';
  id: string;
  name: string;
  /** In the trash: still counts, since restoring it would bring it back unrestricted. */
  inTrash: boolean;
};

type Response = {
  items: DepartmentExclusiveItem[];
  total: number;
};

/**
 * Documents and folders restricted to this department and to no other.
 * Deleting the department would remove their only restriction and make them
 * visible to the whole organization, so deletion is refused while any exist.
 */
@Injectable()
export class ListDepartmentExclusiveItemsUseCase
  implements IUseCase<Params, Response>
{
  constructor(private readonly sequelize: Sequelize) {}

  async execute(
    { organizationId, departmentId }: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const items = await this.sequelize.query<DepartmentExclusiveItem>(
      `
      SELECT 'document' AS "type", d.id, d.name, (d.deleted_at IS NOT NULL) AS "inTrash"
        FROM document_departments dd
        JOIN documents d ON d.id = dd.document_id
       WHERE dd.department_id = :departmentId
         AND d.organization_id = :organizationId
         AND d.purged_at IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM document_departments o
            WHERE o.document_id = dd.document_id AND o.department_id <> :departmentId)
      UNION ALL
      SELECT 'folder' AS "type", f.id, f.name, (f.deleted_at IS NOT NULL) AS "inTrash"
        FROM document_folder_departments fd
        JOIN document_folders f ON f.id = fd.document_folder_id
       WHERE fd.department_id = :departmentId
         AND f.organization_id = :organizationId
         AND NOT EXISTS (
           SELECT 1 FROM document_folder_departments o
            WHERE o.document_folder_id = fd.document_folder_id AND o.department_id <> :departmentId)
      ORDER BY "type" DESC, name ASC
      `,
      {
        replacements: { organizationId, departmentId },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    return { items, total: items.length };
  }
}
