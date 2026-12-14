import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction, WhereOptions, literal } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { createHash } from 'crypto';
import { defaultLocale } from '@doc-era/i18n';
import type { Locale } from '@doc-era/i18n';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { actorNameText, reasonText } from '../audit-text';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import AuditLog, {
  AuditSeverity,
  ResourceType,
} from '../../../database/models/audit-log.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';

type Params = {
  organizationId: string;
  dateFrom?: Date;
  dateTo?: Date;
  action?: AuditAction;
  resourceType?: ResourceType;
  memberId?: string;
  severity?: AuditSeverity;
  format: 'json' | 'csv';
  /** Language of the text the export prints (system actor names). */
  locale?: Locale;
};

type Response = {
  data: string;
  hash: string; // SHA-256 hash for integrity verification
  format: 'json' | 'csv';
  generatedAt: Date;
  recordCount: number;
};

/**
 * An export being produced. `body()` yields the HTTP response body (the
 * same JSON object `execute` returns) piece by piece; `close()` must be
 * called when done, whether or not the body was read to the end.
 */
export interface AuditLogExport {
  body(): AsyncGenerator<string>;
  close(): Promise<void>;
}

const CSV_HEADERS = [
  'ID',
  'Timestamp',
  'User ID',
  'Member ID',
  'Member Name',
  'Member Email',
  'Action',
  'Resource Type',
  'Resource ID',
  'IP Address',
  'Severity',
  'Is System Action',
];

@Injectable()
export class ExportAuditLogsUseCase implements IUseCase<Params, Response> {
  /** Rows loaded per query while exporting. */
  static readonly BATCH_SIZE = 500;

  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
    private readonly sequelize: Sequelize,
    private readonly i18n: I18nService,
  ) {}

  /** Builds the whole export in memory. Prefer `open` for HTTP responses. */
  public async execute(params: Params): Promise<Response> {
    const generatedAt = new Date();
    const transaction = await this.snapshot();
    try {
      const hash = createHash('sha256');
      let data = '';
      let recordCount = 0;
      for await (const piece of this.data(params, transaction, (n) => {
        recordCount = n;
      })) {
        hash.update(piece);
        data += piece;
      }
      return {
        data,
        hash: hash.digest('hex'),
        format: params.format,
        generatedAt,
        recordCount,
      };
    } finally {
      await this.end(transaction);
    }
  }

  /**
   * Starts an export to stream: logs are read in batches (keyset pagination,
   * newest first) inside one read-only snapshot, so the count, the rows and
   * the hash agree even while new logs are written. Fails before anything is
   * sent when the database cannot be reached.
   */
  public async open(params: Params): Promise<AuditLogExport> {
    const generatedAt = new Date();
    const transaction = await this.snapshot();
    let closed: Promise<void> | null = null;
    const close = () => (closed ??= this.end(transaction));

    const self = this;
    return {
      close,
      async *body() {
        try {
          // Key order matches the object `execute` returns
          yield '{"data":"';
          const hash = createHash('sha256');
          let recordCount = 0;
          for await (const piece of self.data(params, transaction, (n) => {
            recordCount = n;
          })) {
            hash.update(piece);
            // Escaped as JSON string content (no surrounding quotes)
            yield JSON.stringify(piece).slice(1, -1);
          }
          yield `","hash":${JSON.stringify(hash.digest('hex'))}` +
            `,"format":${JSON.stringify(params.format)}` +
            `,"generatedAt":${JSON.stringify(generatedAt)}` +
            `,"recordCount":${recordCount}}`;
        } finally {
          await close();
        }
      },
    };
  }

  private snapshot(): Promise<Transaction> {
    return this.sequelize.transaction({
      isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
      readOnly: true,
    });
  }

  /** Read-only, so rolling back just releases the snapshot and connection. */
  private async end(transaction: Transaction): Promise<void> {
    await transaction.rollback().catch(() => undefined);
  }

  /** The export text (`data`), in pieces. Reports the row count at the end. */
  private async *data(
    params: Params,
    transaction: Transaction,
    onCount: (recordCount: number) => void,
  ): AsyncGenerator<string> {
    const where = this.where(params);
    let recordCount = 0;

    if (params.format === 'csv') {
      yield CSV_HEADERS.join(',');
      for await (const logs of this.batches(where, transaction)) {
        recordCount += logs.length;
        yield logs.map((log) => '\n' + this.csvRow(log)).join('');
      }
      onCount(recordCount);
      return;
    }

    // Same text as JSON.stringify(document, null, 2), written log by log
    const total = await this.auditLogModel.count({ where, transaction });
    const { organizationId, dateFrom, dateTo, action, resourceType } = params;
    const { memberId, severity } = params;
    const head = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        organizationId,
        filters: {
          dateFrom,
          dateTo,
          action,
          resourceType,
          memberId,
          severity,
        },
        recordCount: total,
        logs: [],
      },
      null,
      2,
    );
    yield head.slice(0, -'[]\n}'.length) + '[';
    for await (const logs of this.batches(where, transaction)) {
      yield logs
        .map(
          (log, i) =>
            (recordCount + i === 0 ? '' : ',') +
            '\n    ' +
            JSON.stringify(
              this.jsonLog(log, params.locale ?? defaultLocale),
              null,
              2,
            ).replace(/\n/g, '\n    '),
        )
        .join('');
      recordCount += logs.length;
    }
    yield recordCount ? '\n  ]\n}' : ']\n}';
    onCount(recordCount);
  }

  /** All matching logs, newest first, `BATCH_SIZE` at a time. */
  private async *batches(
    where: WhereOptions<AuditLog>,
    transaction: Transaction,
  ): AsyncGenerator<AuditLog[]> {
    let last: AuditLog | null = null;
    for (;;) {
      const batch: AuditLog[] = await this.auditLogModel.findAll({
        where: last
          ? {
              ...where,
              [Op.and]: [
                // Compare with the row itself: no timestamp precision loss
                literal(
                  `("AuditLog"."created_at", "AuditLog"."id") < ` +
                    `(SELECT created_at, id FROM audit_logs WHERE id = ${this.sequelize.escape(last.id)})`,
                ),
              ],
            }
          : where,
        include: [
          {
            model: OrganizationMember,
            as: 'member',
            required: false,
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['id', 'firstName', 'lastName', 'email'],
              },
            ],
          },
        ],
        order: [
          ['createdAt', 'DESC'],
          ['id', 'DESC'],
        ],
        limit: ExportAuditLogsUseCase.BATCH_SIZE,
        transaction,
      });
      if (batch.length) yield batch;
      if (batch.length < ExportAuditLogsUseCase.BATCH_SIZE) return;
      last = batch[batch.length - 1];
    }
  }

  private where(params: Params): WhereOptions<AuditLog> {
    const {
      organizationId,
      dateFrom,
      dateTo,
      action,
      resourceType,
      memberId,
      severity,
    } = params;

    const where: WhereOptions<AuditLog> = {
      organizationId,
    };

    if (dateFrom && dateTo) {
      where.createdAt = {
        [Op.between]: [dateFrom, dateTo],
      };
    } else if (dateFrom) {
      where.createdAt = {
        [Op.gte]: dateFrom,
      };
    } else if (dateTo) {
      where.createdAt = {
        [Op.lte]: dateTo,
      };
    }

    if (action) {
      where.action = action;
    }

    if (resourceType) {
      where.resourceType = resourceType;
    }

    if (memberId) {
      where.memberId = memberId;
    }

    if (severity) {
      where.severity = severity;
    }

    return where;
  }

  private memberName(log: AuditLog): string {
    return [log.member?.user?.firstName, log.member?.user?.lastName]
      .filter(Boolean)
      .join(' ');
  }

  private jsonLog(log: AuditLog, locale: Locale) {
    return {
      id: log.id,
      timestamp: log.createdAt.toISOString(),
      userId: log.userId,
      memberId: log.memberId,
      memberName: this.memberName(log) || null,
      memberEmail: log.member?.user?.email || null,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      metadata: this.metadataText(log.metadata, locale),
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      geolocation: log.geolocation,
      severity: log.severity,
      isSystemAction: log.isSystemAction,
    };
  }

  /** Automatic entries store codes as the actor name and the reason: print them as text. */
  private metadataText(metadata: AuditLog['metadata'], locale: Locale) {
    if (!metadata) return metadata;
    const actor = metadata.actor;
    return {
      ...metadata,
      ...(actor?.name
        ? {
            actor: {
              ...actor,
              name: actorNameText(this.i18n, locale, actor.name),
            },
          }
        : {}),
      ...(metadata.reason
        ? { reason: reasonText(this.i18n, locale, metadata.reason) }
        : {}),
    };
  }

  private csvRow(log: AuditLog): string {
    return [
      log.id,
      log.createdAt.toISOString(),
      log.userId || '',
      log.memberId || '',
      this.memberName(log) || '',
      log.member?.user?.email || '',
      log.action,
      log.resourceType,
      log.resourceId || '',
      log.ipAddress || '',
      log.severity,
      log.isSystemAction ? 'Yes' : 'No',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  }
}
