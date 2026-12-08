import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Document } from '../../../../../database/models/document.model';
import { DocumentFolder } from '../../../../../database/models/document-folder.model';
import { DocumentDepartment } from '../../../../../database/models/document-department.model';
import { DocumentFolderDepartment } from '../../../../../database/models/document-folder-department.model';

interface ResolveDocumentParams {
  documentId: string;
  transaction?: Transaction;
}

interface ResolveFolderParams {
  folderId: string;
  transaction?: Transaction;
}

type ResolveDocumentResponse = string[];
type ResolveFolderResponse = string[];

/**
 * Use case to resolve department IDs for documents and folders.
 *
 * Resolution logic:
 * 1. Get direct departments of the document/folder
 * 2. If has parent folder, get its resolvedDepartmentIds (already calculated)
 * 3. Union of both (direct + parent) - use Set to deduplicate
 * 4. Empty array [] means visible to all organization members
 *
 * This use case performs the synchronous calculation and persistence.
 * It's called by RabbitMQ listeners for async processing.
 */
@Injectable()
export class ResolveDepartmentIdsUseCase
  implements IUseCase<ResolveDocumentParams | ResolveFolderParams, string[]>
{
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentDepartment)
    private readonly documentDepartmentModel: typeof DocumentDepartment,
    @InjectModel(DocumentFolderDepartment)
    private readonly folderDepartmentModel: typeof DocumentFolderDepartment,
  ) {}

  /**
   * Resolve and persist department IDs for a document
   */
  async resolveForDocument(
    params: ResolveDocumentParams,
  ): Promise<ResolveDocumentResponse> {
    const { documentId, transaction } = params;

    // Find document with folder relationship
    const document = await this.documentModel.findByPk(documentId, {
      transaction,
      include: [
        {
          model: this.folderModel,
          as: 'folder',
          required: false,
        },
      ],
    });

    if (!document) {
      throw new Error(`Document ${documentId} not found`);
    }

    // Get direct departments of the document
    const documentDepartments = await this.documentDepartmentModel.findAll({
      where: { documentId },
      attributes: ['departmentId'],
      transaction,
    });

    const directDepartmentIds = documentDepartments.map(
      (dd) => dd.departmentId,
    );

    // If no parent folder, just use direct departments
    if (!document.folderId) {
      const resolvedIds = directDepartmentIds;

      // Persist to database
      await document.update(
        { resolvedDepartmentIds: resolvedIds },
        { transaction },
      );

      return resolvedIds;
    }

    // If has parent folder, get its resolvedDepartmentIds
    const parentFolder = document.folder;

    if (!parentFolder) {
      // Parent folder was deleted or not found
      const resolvedIds = directDepartmentIds;

      await document.update(
        { resolvedDepartmentIds: resolvedIds },
        { transaction },
      );

      return resolvedIds;
    }

    // Union: direct departments + parent folder's resolved departments
    const resolvedIds = Array.from(
      new Set([...directDepartmentIds, ...parentFolder.resolvedDepartmentIds]),
    );

    // Persist to database
    await document.update(
      { resolvedDepartmentIds: resolvedIds },
      { transaction },
    );

    return resolvedIds;
  }

  /**
   * Resolve and persist department IDs for a folder
   */
  async resolveForFolder(
    params: ResolveFolderParams,
  ): Promise<ResolveFolderResponse> {
    const { folderId, transaction } = params;

    // Find folder with parent relationship
    const folder = await this.folderModel.findByPk(folderId, {
      transaction,
      include: [
        {
          model: this.folderModel,
          as: 'parentFolder',
          required: false,
        },
      ],
    });

    if (!folder) {
      throw new Error(`Folder ${folderId} not found`);
    }

    // Get direct departments of the folder
    const folderDepartments = await this.folderDepartmentModel.findAll({
      where: { documentFolderId: folderId },
      attributes: ['departmentId'],
      transaction,
    });

    const directDepartmentIds = folderDepartments.map((fd) => fd.departmentId);

    // If no parent folder, just use direct departments
    if (!folder.parentFolderId) {
      const resolvedIds = directDepartmentIds;

      // Persist to database
      await folder.update(
        { resolvedDepartmentIds: resolvedIds },
        { transaction },
      );

      return resolvedIds;
    }

    // If has parent folder, get its resolvedDepartmentIds
    const parentFolder = folder.parentFolder;

    if (!parentFolder) {
      // Parent folder was deleted or not found
      const resolvedIds = directDepartmentIds;

      await folder.update(
        { resolvedDepartmentIds: resolvedIds },
        { transaction },
      );

      return resolvedIds;
    }

    // Union: direct departments + parent folder's resolved departments
    const resolvedIds = Array.from(
      new Set([...directDepartmentIds, ...parentFolder.resolvedDepartmentIds]),
    );

    // Persist to database
    await folder.update(
      { resolvedDepartmentIds: resolvedIds },
      { transaction },
    );

    return resolvedIds;
  }

  async execute(_params: any): Promise<string[]> {
    // This is a multi-method use case
    // Callers should use resolveForDocument or resolveForFolder directly
    throw new Error(
      'Use resolveForDocument or resolveForFolder methods directly',
    );
  }
}
