import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, defer, from } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { Request } from 'express';
import { isRabbitContext } from '@golevelup/nestjs-rabbitmq';
import { AuditService, AuditActor } from './audit.service';
import { GeolocationService } from './services/geolocation.service';
import {
  AuditLookupService,
  ExternalActor,
  ItemName,
} from './services/audit-lookup.service';
import { getClientIp } from '../../shared/utils/get-client-ip';
import {
  AuditRoute,
  AuditRouteContext,
  auditEntryForRequest,
} from './audit-routes';
import { redact } from './redact';

/** Params that never identify the item an entry is about. */
const NOT_AN_ID = new Set(['orgId', 'token']);

function statusOf(error: any): number | undefined {
  if (typeof error?.getStatus === 'function') return error.getStatus();
  return error?.status ?? error?.statusCode;
}

/**
 * Audit Interceptor
 *
 * Records an audit entry for every HTTP route listed in AUDIT_ROUTES, after
 * the handler finishes (and, for routes with `failure`, when it is refused).
 * Recording happens in the background: it never delays or breaks a request.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly auditService: AuditService,
    private readonly geolocationService: GeolocationService,
    private readonly lookup: AuditLookupService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (isRabbitContext(context) || context.getType() !== 'http') {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<Request>();
    const entry = this.entryFor(request);
    if (!entry) return next.handle();

    // Token-based routes are resolved before the handler runs, because
    // signing or downloading can invalidate the token.
    const before = async () => ({
      external: await this.resolveExternal(entry, request),
      nameBefore: await this.nameBefore(entry, request),
    });
    return defer(() => from(before())).pipe(
      switchMap(({ external, nameBefore }) =>
        next.handle().pipe(
          tap({
            next: (result) =>
              void this.record(
                entry,
                request,
                external,
                nameBefore,
                result,
                null,
              ),
            error: (error) =>
              void this.record(
                entry,
                request,
                external,
                nameBefore,
                null,
                error,
              ),
          }),
        ),
      ),
    );
  }

  private entryFor(request: Request): AuditRoute | null {
    const entry = auditEntryForRequest(
      request.method,
      (request as any).route?.path,
    );
    return entry && !('skip' in entry) ? entry : null;
  }

  private async resolveExternal(
    entry: AuditRoute,
    request: Request,
  ): Promise<ExternalActor | null> {
    const token = request.params?.token;
    if (entry.org === 'signerToken' && token)
      return this.lookup.signerByAccessToken(token);
    if (entry.org === 'downloadSession' && token)
      return this.lookup.signerByDownloadSession(token);
    if (entry.org === 'signatureRequest' && request.params?.signerId) {
      return this.lookup.signerById(request.params.signerId);
    }
    return null;
  }

  /** Name of the item a request targets, read before it is changed or deleted. */
  private async nameBefore(
    entry: AuditRoute,
    request: Request,
  ): Promise<ItemName | null> {
    const params = request.params ?? {};
    const key =
      typeof entry.id === 'string'
        ? entry.id
        : entry.id
          ? undefined
          : Object.keys(params)
              .reverse()
              .find((k) => !NOT_AN_ID.has(k));
    const id = key ? params[key] : undefined;
    return id ? this.lookup.nameOf(entry.resource, id, params.itemType) : null;
  }

  private async record(
    entry: AuditRoute,
    request: Request,
    external: ExternalActor | null,
    nameBefore: ItemName | null,
    result: unknown,
    error: unknown,
  ): Promise<void> {
    try {
      const user = (request as any).user;
      const ctx: AuditRouteContext = {
        params: request.params ?? {},
        query: (request.query as Record<string, unknown>) ?? {},
        body: request.body ?? {},
        result,
        user,
      };
      if (!error && entry.when && !entry.when(ctx)) return;

      let action =
        typeof entry.action === 'function' ? entry.action(ctx) : entry.action;
      let severity = entry.severity;
      let failure: Record<string, unknown> | null = null;
      if (error) {
        const status = statusOf(error);
        if (
          !entry.failure ||
          !status ||
          !entry.failure.statuses.includes(status)
        )
          return;
        action = entry.failure.action;
        severity = entry.failure.severity ?? severity;
        failure = {
          outcome: 'failed',
          status,
          message: (error as any)?.message,
        };
      }

      // Organization
      const source = entry.org ?? (ctx.params.orgId ? 'param' : 'none');
      const organizationId =
        source === 'param'
          ? (ctx.params.orgId ?? null)
          : source === 'body'
            ? (ctx.body?.organizationId ?? null)
            : source === 'none'
              ? null
              : source === 'result'
                ? ((result as any)?.file?.organizationId ?? null)
                : (external?.organizationId ?? null);

      // Actor
      const actorKind = entry.actor ?? 'user';
      let actor: AuditActor | undefined;
      let userId: string | null = null;
      if (actorKind === 'admin') {
        actor = {
          type: 'admin',
          id: user?.id ?? null,
          email: user?.email ?? null,
        };
      } else if (actorKind === 'external') {
        actor = external
          ? {
              type: 'external',
              id: external.signerId,
              name: external.name,
              email: external.email,
            }
          : { type: 'external' };
        userId = user?.id ?? null; // a member can also use a public link while signed in
      } else if (actorKind === 'anonymous') {
        actor = { type: 'anonymous' };
      } else {
        userId = entry.userId?.(ctx) ?? user?.id ?? null;
      }
      const memberId =
        organizationId && userId
          ? await this.lookup.memberId(organizationId, userId)
          : null;

      // Item
      let resourceId: string | null | undefined;
      if (typeof entry.id === 'string') resourceId = ctx.params[entry.id];
      else if (typeof entry.id === 'function') resourceId = entry.id(ctx);
      else {
        const param = Object.keys(ctx.params)
          .reverse()
          .find((k) => !NOT_AN_ID.has(k));
        resourceId = param ? ctx.params[param] : ((result as any)?.id ?? null);
      }
      if (!resourceId && external && entry.resource === 'signature_request') {
        resourceId = external.signatureRequestId;
      }
      const ownName = entry.name?.(ctx);
      const resourceName = ownName ?? nameBefore?.name;
      // A version is "Version N of <document>": the number travels apart so
      // each reader words it in their language.
      const versionNumber = ownName ? undefined : nameBefore?.versionNumber;

      // Details
      const base =
        entry.details?.(ctx) ??
        (request.method !== 'GET' && ctx.body && Object.keys(ctx.body).length
          ? { input: ctx.body }
          : undefined);
      const details = redact({
        ...(base ?? {}),
        ...(versionNumber !== undefined ? { versionNumber } : {}),
        ...(external
          ? { signatureRequestId: external.signatureRequestId }
          : {}),
        ...(failure ?? {}),
      }) as Record<string, unknown>;

      // Where from
      const ipAddress = getClientIp(request) || null;
      const geolocation = ipAddress
        ? await this.geolocationService
            .getGeolocation(ipAddress)
            .catch(() => null)
        : null;

      await this.auditService.log({
        organizationId,
        userId,
        memberId,
        action,
        resourceType: entry.resource,
        resourceId: resourceId ? String(resourceId) : null,
        resourceName: resourceName ? String(resourceName) : null,
        actor,
        metadata: Object.keys(details).length ? { details } : {},
        ipAddress,
        userAgent: request.headers['user-agent'] || null,
        geolocation,
        severity,
      });
    } catch (e) {
      this.logger.error('Audit recording failed', (e as Error)?.stack);
    }
  }
}
