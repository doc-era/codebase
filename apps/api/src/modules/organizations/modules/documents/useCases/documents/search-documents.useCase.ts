import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op, literal, QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentContent from '../../../../../../database/models/document-content.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

type Params = {
  organizationId: string;
  userId: string;
  query: string;
  folderId?: string;
  departmentIds?: string[];
  page?: number;
  limit?: number;
};

type DocumentResult = {
  id: string;
  name: string;
  description: string | null;
  folderId: string | null;
  folder: {
    id: string;
    name: string;
  } | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  latestVersion: {
    id: string;
    versionNumber: number;
    originalFilename: string;
    mimeType: string;
    size: number;
    createdAt: Date;
    ocrStatus?: string;
    ocrConfidence?: number;
  } | null;
  snippet?: string;
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  documents: DocumentResult[];
  searchedContent: boolean;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
};

@Injectable()
export class SearchDocumentsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(SearchDocumentsUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
    private readonly checkProductActiveUseCase: CheckProductActiveUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      userId,
      query,
      folderId,
      departmentIds,
      page = 1,
      limit = 10,
    } = params;

    // Check if organization has document intelligence product
    const hasIntelligence = await this.checkProductActiveUseCase.execute({
      organizationId,
      productSlug: 'document-intelligence',
    });

    this.logger.debug(
      `Organization ${organizationId} has intelligence: ${hasIntelligence}`,
    );

    // Get user's departments
    const member = await this.memberModel.findOne({
      where: { userId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    const userDepartmentIds = member?.departments?.map((dept) => dept.id) || [];

    // Search text as a safely quoted SQL literal (never interpolate raw input)
    const searchQuery = query.trim();
    const tsQuery = `plainto_tsquery('portuguese', ${this.sequelize.escape(searchQuery)})`;
    const sqlTextArray = (ids: string[]) =>
      `ARRAY[${ids.map((id) => this.sequelize.escape(id)).join(',')}]::text[]`;

    // Build WHERE conditions
    const whereConditions: any = {
      organizationId,
    };

    // Add folder filter if specified
    if (folderId) {
      whereConditions.folderId = folderId;
    }

    // Build full-text search condition using proper aliases
    const searchConditions = [
      literal(`to_tsvector('portuguese', "Document"."name") @@ ${tsQuery}`),
      literal(
        `to_tsvector('portuguese', COALESCE("Document"."description", '')) @@ ${tsQuery}`,
      ),
    ];

    // Add content search if product is active using EXISTS subquery
    if (hasIntelligence) {
      searchConditions.push(
        literal(
          `EXISTS (
            SELECT 1 FROM "document_versions" AS "dv"
            INNER JOIN "document_contents" AS "dc" ON "dc"."document_version_id" = "dv"."id"
            WHERE "dv"."document_id" = "Document"."id"
            AND to_tsvector('portuguese', COALESCE("dc"."extracted_text", '')) @@ ${tsQuery}
          )`,
        ),
      );
    }

    // Apply search conditions
    if (searchConditions.length > 0) {
      whereConditions[Op.and] = whereConditions[Op.and] || [];
      whereConditions[Op.and].push({ [Op.or]: searchConditions });
    }

    // Apply department access filter using resolved_department_ids
    // Rule: User has access if:
    // 1. resolved_department_ids = [] (visible to all organization members), OR
    // 2. User is member of at least one of the resolved_department_ids
    whereConditions[Op.and] = whereConditions[Op.and] || [];

    if (userDepartmentIds.length > 0) {
      // Use JSONB ?| operator to check if any department ID exists in the array
      // ?| checks if any of the provided keys exist in the JSONB array
      whereConditions[Op.and].push(
        literal(
          `("Document"."resolved_department_ids" = '[]'::jsonb OR "Document"."resolved_department_ids" ?| ${sqlTextArray(userDepartmentIds)})`,
        ),
      );
    } else {
      // User has no departments, can only see documents without departments (empty array)
      whereConditions[Op.and].push(
        literal(`"Document"."resolved_department_ids" = '[]'::jsonb`),
      );
    }

    // Optional department filter chosen by the user: only documents restricted
    // to at least one of the selected departments. It narrows the access rule
    // above (never widens it); org-wide documents (no departments) are left out.
    if (departmentIds && departmentIds.length > 0) {
      whereConditions[Op.and].push(
        literal(
          `"Document"."resolved_department_ids" ?| ${sqlTextArray(departmentIds)}`,
        ),
      );
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    const includeArray: any[] = [
      {
        model: OrganizationDepartment,
        as: 'departments',
        through: { attributes: [] },
        required: false,
      },
      {
        model: DocumentFolder,
        as: 'folder',
        attributes: ['id', 'name'],
        required: false,
      },
    ];

    // Find documents with count
    const { rows: documents, count: total } =
      await this.documentModel.findAndCountAll({
        where: whereConditions,
        include: includeArray,
        limit,
        offset,
        distinct: true,
        subQuery: false,
        order: [['updatedAt', 'DESC']],
        transaction,
      });

    // Fetch latest versions separately for each document
    const documentsWithVersions = await Promise.all(
      documents.map(async (doc) => {
        const versionIncludes: any[] = [
          {
            model: StorageFile,
            as: 'storageFile',
            attributes: ['id', 'originalFilename', 'mimeType', 'size'],
            required: true,
          },
        ];

        // Add document content if product is active
        if (hasIntelligence) {
          versionIncludes.push({
            model: DocumentContent,
            as: 'documentContent',
            attributes: ['id', 'ocrStatus', 'ocrConfidence', 'extractedText'],
            required: false,
          });
        }

        const latestVersion = await DocumentVersion.findOne({
          where: { documentId: doc.id },
          include: versionIncludes,
          order: [['versionNumber', 'DESC']],
          transaction,
        });

        return {
          ...doc.get({ plain: true }),
          latestVersion,
        };
      }),
    );

    // Format results and generate snippets
    const results: DocumentResult[] = await Promise.all(
      documentsWithVersions.map(async (docData: any) => {
        const latestVersion = docData.latestVersion;
        let snippet: string | undefined;

        // Generate snippet if content search is enabled and there's a match
        if (hasIntelligence && latestVersion?.documentContent?.extractedText) {
          const content = latestVersion.documentContent.extractedText;

          // Generate snippet using PostgreSQL ts_headline
          const snippetResult = await this.sequelize.query<{
            snippet: string;
          }>(
            `SELECT ts_headline('portuguese', :content, plainto_tsquery('portuguese', :query), 
              'MaxWords=20, MinWords=15, StartSel=<mark>, StopSel=</mark>') as snippet`,
            {
              replacements: { content, query: searchQuery },
              type: QueryTypes.SELECT,
              transaction,
            },
          );

          if (snippetResult && snippetResult.length > 0 && snippetResult[0]) {
            snippet = snippetResult[0].snippet;
          }
        }

        return {
          id: docData.id,
          name: docData.name,
          description: docData.description,
          folderId: docData.folderId,
          folder: docData.folder
            ? {
                id: docData.folder.id,
                name: docData.folder.name,
              }
            : null,
          departments: docData.departments.map((dept: any) => ({
            id: dept.id,
            name: dept.name,
          })),
          latestVersion: latestVersion
            ? {
                id: latestVersion.id,
                versionNumber: latestVersion.versionNumber,
                originalFilename:
                  latestVersion.storageFile.originalFilename || 'Unknown',
                mimeType: latestVersion.storageFile.mimeType,
                size: latestVersion.storageFile.size,
                createdAt: latestVersion.createdAt,
                ...(hasIntelligence &&
                  latestVersion.documentContent && {
                    ocrStatus: latestVersion.documentContent.ocrStatus,
                    ocrConfidence: latestVersion.documentContent.ocrConfidence,
                  }),
              }
            : null,
          snippet,
          createdAt: docData.createdAt,
          updatedAt: docData.updatedAt,
        };
      }),
    );

    const totalPages = Math.ceil(total / limit);

    return {
      documents: results,
      searchedContent: hasIntelligence,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }
}
