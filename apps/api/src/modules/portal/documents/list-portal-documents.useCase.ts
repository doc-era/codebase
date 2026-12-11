import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  buildPortalFolderIndex,
  portalBreadcrumb,
} from './portal-folder-index';
import {
  portalSharedDocumentsQuery,
  portalFileOf,
  PortalSharedLink,
} from './portal-shared-documents';

type Params = {
  session: PortalSession;
  page?: number;
  limit?: number;
  search?: string;
  folderId?: string;
};

type Response = {
  items: Array<{
    id: string;
    name: string;
    sharedAt: string;
    mimeType: string;
    size: number;
    signed: boolean;
  }>;
  total: number;
  folders: Array<{ id: string; name: string; documentCount: number }>;
  breadcrumb: Array<{ id: string; name: string }>;
};

export const PORTAL_DEFAULT_LIMIT = 20;
export const PORTAL_MAX_LIMIT = 100;

@Injectable()
export class ListPortalDocumentsUseCase implements IUseCase<Params, Response> {
  public async execute({
    session,
    page = 1,
    limit = PORTAL_DEFAULT_LIMIT,
    search,
    folderId,
  }: Params): Promise<Response> {
    const safeLimit = Math.min(Math.max(1, limit), PORTAL_MAX_LIMIT);
    const safePage = Math.max(1, page);
    const trimmed = search?.trim();

    // Searching flattens: all shared documents, no folders (phase-1 behavior).
    // Otherwise the page is filtered in SQL by the ids the index puts in the
    // current folder, so `total` matches what is listed.
    let scope: { search?: string; documentIds?: string[] } = {
      search: trimmed || undefined,
    };
    let folders: Response['folders'] = [];
    let breadcrumb: Response['breadcrumb'] = [];
    if (!trimmed) {
      const index = await buildPortalFolderIndex(
        session.organizationId,
        session.customerId,
      );
      const current = folderId ?? null;
      if (current && !index.folders.has(current)) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.portal.documents.folderNotFound',
        );
      }
      scope = {
        documentIds: [...index.folderOfDocument]
          .filter(([, f]) => f === current)
          .map(([id]) => id),
      };
      folders = [...index.folders.values()]
        .filter((f) => f.parentId === current)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((f) => ({ id: f.id, name: f.name, documentCount: f.sharedCount }));
      breadcrumb = portalBreadcrumb(index, current);
    }

    const { rows, count } = await CustomerDocument.findAndCountAll({
      ...portalSharedDocumentsQuery(
        session.organizationId,
        session.customerId,
        scope,
      ),
      order: [
        ['sharedAt', 'DESC'],
        ['id', 'ASC'],
      ],
      limit: safeLimit,
      offset: (safePage - 1) * safeLimit,
      distinct: true,
    });

    return {
      items: (rows as PortalSharedLink[]).map((link) => ({
        id: link.document.id,
        name: link.document.name,
        sharedAt: (link.sharedAt ?? link.createdAt).toISOString(),
        mimeType: portalFileOf(link).mimeType,
        size: portalFileOf(link).size,
        signed: portalFileOf(link).signed,
      })),
      total: count,
      folders,
      breadcrumb,
    };
  }
}
