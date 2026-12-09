import { QueryTypes } from 'sequelize';
import { ModelAttributeColumnOptions } from 'sequelize';
import { getAssociations, ModelCtor, Sequelize } from 'sequelize-typescript';
import { loadAllModels } from '../../tests/utils/models';
import { testDatabaseOptions } from '../../tests/utils/testDatabase';

/**
 * Schema drift check: the test database is built from `db/migrations` (what
 * production runs), and this spec compares it with what the Sequelize models
 * declare: tables, columns, types, nullability, literal defaults, enum values,
 * primary keys, foreign keys (+ ON DELETE) and unique indexes.
 *
 * When it fails, decide which side is right:
 *  - the migration is the truth for existing data → fix the model;
 *  - the model encodes the intended rule → add a NEW migration (never edit a
 *    shipped one);
 *  - the difference is intentional → add it to ALLOWED_DRIFT with a reason.
 *
 * Not compared: non-unique indexes (performance only), ON UPDATE (ids are
 * never updated), and JS-side defaults (UUIDV4 / NOW), which Sequelize fills
 * in itself. RESTRICT and NO ACTION are treated as the same rule.
 */

/**
 * Intentional differences. Each pattern is matched against the failure
 * messages, must match at least one (stale entries fail too) and says why.
 */
const ALLOWED_DRIFT: { match: RegExp; reason: string }[] = [
  // --- Rules (whole categories) -------------------------------------------
  {
    match: /: default: model none, db /,
    reason:
      'Default only in the DB: Sequelize leaves unset attributes out of the ' +
      'INSERT, so the DB default applies (same in tests and production).',
  },
  {
    match: /: nullable: model true, db false \(db default /,
    reason:
      'NOT NULL with a DB default: an omitted value gets the default. Making ' +
      'the model NOT NULL would need the same default on the model too.',
  },
  {
    match: /\.(created_at|updated_at): nullable: model true, db false$/,
    reason: 'Timestamps Sequelize always sets itself.',
  },
  {
    match: /: on delete: model [A-Z ]+ \(Sequelize default\), db /,
    reason:
      'The model does not declare ON DELETE (this is the Sequelize ' +
      'association default, which only sync() used). Sequelize does not ' +
      'emulate ON DELETE, so the migration rule is what runs. Declare ' +
      '`onDelete` on the association to have it checked.',
  },
  {
    match: /^SequelizeMeta: table has no model$/,
    reason: 'sequelize-cli migration bookkeeping.',
  },
  // --- Single columns -------------------------------------------------------
  {
    match: /^scheduled_tasks\.task_type: enum values not declared in model: /,
    reason:
      'Legacy task types: Postgres cannot drop enum values; the code only ' +
      'creates the types in TaskType.',
  },
  {
    match:
      /^(audit_logs\.(action|resource_type)|document_contents\.ocr_status): type: model enum, db character varying\(50\)$/,
    reason:
      'varchar in the DB so a new value needs no migration; the model ENUM ' +
      'documents the allowed values.',
  },
  {
    match:
      /^document_date_notification_sent: unique \(document_date_notification_id, sent_to_user_id, <expression>\) not declared in model/,
    reason:
      'Expression index (one notification per user per day, on ' +
      'date_only(sent_at)); not expressible as a model index.',
  },
];

type DbColumn = {
  table: string;
  column: string;
  type: string;
  nullable: boolean;
  default: string | null;
  enumValues: string[] | null;
};
type DbForeignKey = {
  table: string;
  column: string;
  refTable: string;
  refColumn: string;
  onDelete: string;
};
type DbUnique = {
  table: string;
  name: string;
  columns: string[];
  predicate: string | null;
  primary: boolean;
  expression: boolean;
};

const ON_DELETE: Record<string, string> = {
  a: 'NO ACTION',
  r: 'NO ACTION', // RESTRICT ≈ NO ACTION (only deferral differs)
  c: 'CASCADE',
  n: 'SET NULL',
  d: 'SET DEFAULT',
};

/** Canonical Postgres type (as `format_type` prints it) for a model attribute. */
const modelColumnType = (type: any): string | null => {
  const key: string = type.key ?? type.constructor?.key;
  const options = type.options ?? {};
  switch (key) {
    case 'VIRTUAL':
      return null;
    case 'STRING':
      return options.binary
        ? 'bytea'
        : `character varying(${options.length ?? 255})`;
    case 'CHAR':
      return `character(${options.length ?? 255})`;
    case 'TEXT':
      return 'text';
    case 'CITEXT':
      return 'citext';
    case 'UUID':
      return 'uuid';
    case 'INTEGER':
      return 'integer';
    case 'BIGINT':
      return 'bigint';
    case 'SMALLINT':
      return 'smallint';
    case 'BOOLEAN':
      return 'boolean';
    case 'DATE':
      return 'timestamp with time zone';
    case 'DATEONLY':
      return 'date';
    case 'TIME':
      return 'time without time zone';
    case 'DECIMAL':
      return options.precision
        ? `numeric(${options.precision},${options.scale ?? 0})`
        : 'numeric';
    case 'FLOAT':
    case 'DOUBLE PRECISION':
    case 'DOUBLE':
      return 'double precision';
    case 'REAL':
      return 'real';
    case 'JSON':
      return 'json';
    case 'JSONB':
      return 'jsonb';
    case 'BLOB':
      return 'bytea';
    case 'TSVECTOR':
      return 'tsvector';
    case 'INET':
      return 'inet';
    case 'ENUM':
      return 'enum';
    case 'ARRAY':
      return `${modelColumnType(options.type ?? type.type)}[]`;
    default:
      return `unknown(${key})`;
  }
};

/** Literal default as Postgres prints it, without casts/quotes; null for JS-side defaults. */
const normalizeDbDefault = (value: string | null): string | null => {
  if (value === null) return null;
  let v = value.trim();
  if (/^nextval\(/i.test(v)) return 'serial';
  if (/^(now\(\)|current_timestamp|transaction_timestamp\(\))/i.test(v))
    return 'NOW';
  if (/^(gen_random_uuid|uuid_generate_v4)\(\)$/i.test(v)) return 'UUIDV4';
  // strip trailing casts:  'BRL'::character varying, '{}'::jsonb, ...
  v = v.replace(/(::[a-z_ ]+(\(\d+(,\d+)?\))?(\[\])?)+$/i, '');
  if (v.startsWith('(') && v.endsWith(')')) v = v.slice(1, -1);
  if (v.startsWith("'") && v.endsWith("'"))
    v = v.slice(1, -1).replace(/''/g, "'");
  return v;
};

const normalizeModelDefault = (
  value: unknown,
): { value: string | null; jsSide: boolean } => {
  if (value === undefined || value === null)
    return { value: null, jsSide: false };
  const key = (value as any)?.key ?? (value as any)?.constructor?.key;
  if (key === 'NOW') return { value: 'NOW', jsSide: true };
  if (key === 'UUIDV4' || key === 'UUIDV1')
    return { value: 'UUIDV4', jsSide: true };
  if (typeof value === 'function') return { value: 'fn', jsSide: true };
  if (value instanceof Date) return { value: 'date', jsSide: true };
  if (typeof value === 'object')
    return { value: JSON.stringify(value), jsSide: false };
  return { value: String(value), jsSide: false };
};

const sameDefault = (model: string, db: string): boolean => {
  if (model === db) return true;
  if (/^[0-9.]+$/.test(model) && /^[0-9.]+$/.test(db))
    return Number(model) === Number(db);
  try {
    return JSON.stringify(JSON.parse(db)) === model;
  } catch {
    return false;
  }
};

const tableNameOf = (ref: unknown): string => {
  if (typeof ref === 'string') return ref;
  const r = ref as any;
  if (r?.tableName) return r.tableName;
  if (typeof r?.getTableName === 'function') {
    const t = r.getTableName();
    return typeof t === 'string' ? t : t.tableName;
  }
  return String(ref);
};

const uniqueKey = (columns: string[], partial: boolean, expression = false) =>
  `(${[...columns].sort().join(', ')}${expression ? ', <expression>' : ''})${partial ? ' partial' : ''}`;

describe('Schema drift: migrations vs models', () => {
  let sequelize: Sequelize;
  let models: ModelCtor[];
  let dbColumns: DbColumn[];
  let dbForeignKeys: DbForeignKey[];
  let dbUniques: DbUnique[];
  const diffs: string[] = [];

  beforeAll(async () => {
    models = loadAllModels();
    sequelize = new Sequelize({ ...testDatabaseOptions(), models });

    dbColumns = await sequelize.query<DbColumn>(
      `SELECT c.relname AS "table", a.attname AS "column",
              format_type(a.atttypid, a.atttypmod) AS "type",
              NOT a.attnotnull AS "nullable",
              pg_get_expr(d.adbin, d.adrelid) AS "default",
              CASE WHEN t.typtype = 'e' THEN
                (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
                   FROM pg_enum e WHERE e.enumtypid = t.oid)
              END AS "enumValues"
         FROM pg_attribute a
         JOIN pg_class c ON c.oid = a.attrelid AND c.relkind = 'r'
         JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
         JOIN pg_type t ON t.oid = a.atttypid
         LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
        WHERE a.attnum > 0 AND NOT a.attisdropped`,
      { type: QueryTypes.SELECT },
    );

    dbForeignKeys = await sequelize.query<DbForeignKey>(
      `SELECT c.conrelid::regclass::text AS "table", a.attname AS "column",
              c.confrelid::regclass::text AS "refTable", af.attname AS "refColumn",
              c.confdeltype AS "onDelete"
         FROM pg_constraint c
         JOIN pg_namespace n ON n.oid = c.connamespace AND n.nspname = 'public'
         JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
         JOIN pg_attribute af ON af.attrelid = c.confrelid AND af.attnum = c.confkey[1]
        WHERE c.contype = 'f'`,
      { type: QueryTypes.SELECT },
    );

    dbUniques = await sequelize.query<DbUnique>(
      `SELECT t.relname AS "table", i.relname AS "name",
              array_agg(a.attname::text ORDER BY a.attname) AS "columns",
              0 = ANY(x.indkey) AS "expression",
              pg_get_expr(x.indpred, x.indrelid) AS "predicate",
              x.indisprimary AS "primary"
         FROM pg_index x
         JOIN pg_class t ON t.oid = x.indrelid
         JOIN pg_class i ON i.oid = x.indexrelid
         JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
         JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(x.indkey)
        WHERE x.indisunique
        GROUP BY t.relname, i.relname, x.indpred, x.indrelid, x.indisprimary,
                 x.indkey`,
      { type: QueryTypes.SELECT },
    );

    const dbTables = new Set(dbColumns.map((c) => c.table));

    // ON DELETE rules a model declares itself (`onDelete` on an association
    // decorator), keyed "table.column". Everything else on a model is the
    // Sequelize association default, which only `sync()` ever used.
    const declaredOnDelete = new Map<string, string>();
    const associationForeignKeys = new Set<string>();
    for (const model of models) {
      for (const association of getAssociations(model.prototype) ?? []) {
        const declared = (association as any).options?.onDelete as
          | string
          | undefined;
        const as = association.getAs() as string;
        const seqAssociation = (model as any).associations?.[as];
        if (
          !seqAssociation ||
          seqAssociation.associationType === 'BelongsToMany'
        )
          continue;
        const owner =
          seqAssociation.associationType === 'BelongsTo'
            ? seqAssociation.source
            : seqAssociation.target;
        const field =
          owner.getAttributes()[seqAssociation.foreignKey]?.field ??
          seqAssociation.foreignKey;
        associationForeignKeys.add(`${tableNameOf(owner)}.${field}`);
        if (declared) {
          declaredOnDelete.set(
            `${tableNameOf(owner)}.${field}`,
            declared.toUpperCase().replace('RESTRICT', 'NO ACTION'),
          );
        }
      }
    }

    for (const model of models) {
      const table = tableNameOf(model);
      if (!dbTables.has(table)) {
        diffs.push(`${table}: table missing in migrations`);
        continue;
      }
      const attributes = model.getAttributes() as Record<
        string,
        ModelAttributeColumnOptions & { field?: string; references?: any }
      >;
      const fieldOf = (name: string) => attributes[name]?.field ?? name;
      const columns = new Map(
        dbColumns.filter((c) => c.table === table).map((c) => [c.column, c]),
      );
      const modelFields = new Set<string>();
      const pk: string[] = [];
      const uniqueGroups = new Map<string, string[]>();

      for (const [name, attr] of Object.entries(attributes)) {
        const type = modelColumnType(attr.type);
        if (type === null) continue;
        const field = attr.field ?? name;
        modelFields.add(field);
        const where = `${table}.${field}`;
        const db = columns.get(field);
        if (!db) {
          diffs.push(`${where}: column missing in migrations`);
          continue;
        }

        if (type === 'enum') {
          const values: string[] =
            (attr as any).values ?? (attr.type as any).values;
          if (!db.enumValues) {
            diffs.push(`${where}: type: model enum, db ${db.type}`);
          } else {
            const missing = values.filter((v) => !db.enumValues!.includes(v));
            const extra = db.enumValues.filter((v) => !values.includes(v));
            if (missing.length) {
              diffs.push(
                `${where}: enum values missing in migrations: [${missing.join(', ')}]`,
              );
            }
            if (extra.length) {
              diffs.push(
                `${where}: enum values not declared in model: [${extra.join(', ')}]`,
              );
            }
          }
        } else if (type !== db.type) {
          diffs.push(`${where}: type: model ${type}, db ${db.type}`);
        }

        const modelNullable = attr.primaryKey
          ? false
          : attr.allowNull !== false;
        if (modelNullable !== db.nullable) {
          diffs.push(
            `${where}: nullable: model ${modelNullable}, db ${db.nullable}${db.default ? ` (db default ${db.default})` : ''}`,
          );
        }

        const modelDefault = normalizeModelDefault(attr.defaultValue);
        const dbDefault = normalizeDbDefault(db.default);
        if (modelDefault.jsSide) {
          if (dbDefault !== null && dbDefault !== modelDefault.value) {
            diffs.push(
              `${where}: default: model ${modelDefault.value} (JS), db ${db.default}`,
            );
          }
        } else if (modelDefault.value !== null || dbDefault !== null) {
          if (
            modelDefault.value === null ||
            dbDefault === null ||
            !sameDefault(modelDefault.value, dbDefault)
          ) {
            diffs.push(
              `${where}: default: model ${modelDefault.value ?? 'none'}, db ${db.default ?? 'none'}`,
            );
          }
        }

        if (attr.primaryKey) pk.push(field);

        if (attr.unique) {
          const group =
            attr.unique === true
              ? `__${field}`
              : typeof attr.unique === 'string'
                ? attr.unique
                : (attr.unique as any).name;
          uniqueGroups.set(group, [...(uniqueGroups.get(group) ?? []), field]);
        }

        const dbFk = dbForeignKeys.find(
          (fk) => fk.table === table && fk.column === field,
        );
        if (attr.references) {
          const refTable = tableNameOf(attr.references.model);
          // Declared on the association, or on the column itself (FK without
          // an association); otherwise it is the Sequelize association default.
          const columnOnDelete = (attr.onDelete ?? 'NO ACTION')
            .toUpperCase()
            .replace('RESTRICT', 'NO ACTION');
          const modelOnDelete =
            declaredOnDelete.get(where) ??
            (associationForeignKeys.has(where)
              ? `${columnOnDelete} (Sequelize default)`
              : columnOnDelete);
          if (!dbFk) {
            diffs.push(
              `${where}: foreign key -> ${refTable} (ON DELETE ${modelOnDelete}) missing in migrations`,
            );
          } else {
            if (dbFk.refTable !== refTable) {
              diffs.push(
                `${where}: foreign key target: model ${refTable}, db ${dbFk.refTable}`,
              );
            }
            if (
              ON_DELETE[dbFk.onDelete] !==
              modelOnDelete.replace(' (Sequelize default)', '')
            ) {
              diffs.push(
                `${where}: on delete: model ${modelOnDelete}, db ${ON_DELETE[dbFk.onDelete]}`,
              );
            }
          }
        } else if (dbFk) {
          diffs.push(
            `${where}: foreign key -> ${dbFk.refTable} (ON DELETE ${ON_DELETE[dbFk.onDelete]}) not declared in model`,
          );
        }
      }

      for (const column of columns.keys()) {
        if (!modelFields.has(column)) {
          diffs.push(`${table}.${column}: column not declared in model`);
        }
      }

      // Primary key
      const dbPk = dbUniques.find((u) => u.table === table && u.primary);
      if (uniqueKey(pk, false) !== uniqueKey(dbPk?.columns ?? [], false)) {
        diffs.push(
          `${table}: primary key: model ${uniqueKey(pk, false)}, db ${uniqueKey(dbPk?.columns ?? [], false)}`,
        );
      }

      // Unique constraints / indexes
      const modelUniques = new Map<string, string>(); // key -> label
      for (const fields of uniqueGroups.values()) {
        modelUniques.set(uniqueKey(fields, false), 'column unique');
      }
      for (const index of (model.options.indexes ?? []) as any[]) {
        if (!index.unique) continue;
        const fields = (index.fields as any[]).map((f) =>
          fieldOf(typeof f === 'string' ? f : (f.name ?? f.attribute)),
        );
        modelUniques.set(uniqueKey(fields, !!index.where), index.name ?? '');
      }
      const dbUniqueKeys = new Map<string, DbUnique>();
      for (const u of dbUniques.filter(
        (u) => u.table === table && !u.primary,
      )) {
        dbUniqueKeys.set(uniqueKey(u.columns, !!u.predicate, u.expression), u);
      }
      const dbPkKey = dbPk ? uniqueKey(dbPk.columns, false) : null;
      for (const [key, label] of modelUniques) {
        if (!dbUniqueKeys.has(key) && key !== dbPkKey) {
          diffs.push(
            `${table}: unique ${key} missing in migrations (${label})`,
          );
        }
      }
      for (const [key, u] of dbUniqueKeys) {
        if (!modelUniques.has(key)) {
          diffs.push(
            `${table}: unique ${key} not declared in model (${u.name}${u.predicate ? ` WHERE ${u.predicate}` : ''})`,
          );
        }
      }
    }

    const modelTables = new Set(models.map(tableNameOf));
    for (const table of dbTables) {
      if (!modelTables.has(table)) {
        diffs.push(`${table}: table has no model`);
      }
    }
  });

  afterAll(() => sequelize.close());

  it('the migrated schema matches the models (or the difference is allow-listed)', () => {
    const unexpected = diffs.filter(
      (d) => !ALLOWED_DRIFT.some(({ match }) => match.test(d)),
    );
    expect(unexpected).toEqual([]);
  });

  it('every allow-listed difference still exists', () => {
    const stale = ALLOWED_DRIFT.filter(
      ({ match }) => !diffs.some((d) => match.test(d)),
    ).map(({ match }) => match.source);
    expect(stale).toEqual([]);
  });
});
