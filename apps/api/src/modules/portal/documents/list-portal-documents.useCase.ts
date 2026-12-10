import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  portalSharedDocumentsQuery,
  PortalSharedLink,
} from './portal-shared-documents';

type Params = {
  session: PortalSession;
  page?: number;
  limit?: number;
  search?: string;
};

type Response = {
  items: Array<{
    id: string;
    name: string;
    sharedAt: string;
    mimeType: string;
    size: number;
  }>;
  total: number;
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
  }: Params): Promise<Response> {
    const safeLimit = Math.min(Math.max(1, limit), PORTAL_MAX_LIMIT);
    const safePage = Math.max(1, page);
    const trimmed = search?.trim();

    const { rows, count } = await CustomerDocument.findAndCountAll({
      ...portalSharedDocumentsQuery(
        session.organizationId,
        session.customerId,
        { search: trimmed || undefined },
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
        mimeType: link.portalVersion.storageFile.mimeType,
        size: Number(link.portalVersion.storageFile.size),
      })),
      total: count,
    };
  }
}
