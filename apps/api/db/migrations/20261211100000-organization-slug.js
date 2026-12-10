'use strict';

/**
 * organizations.slug: the subdomain of the organization's client portal.
 * Backfilled from the name (soft-deleted organizations included, oldest first
 * so the oldest keeps the plain slug), then NOT NULL + unique.
 *
 * The slug rules are duplicated from src/shared/utils/slug.ts: migrations are
 * plain JS and cannot import TS.
 *
 * The column also gets a DB default ('org-' + 12 random hex chars). Deploys run
 * this migration before the new API is released, so for a while the old API
 * (which knows nothing about slugs) still creates organizations: without the
 * default its INSERTs would hit NOT NULL. The new API always sets a proper
 * slug; a defaulted one can be renamed later in the portal settings.
 */
const MAX_LENGTH = 40;
const MIN_LENGTH = 3;
const RESERVED = new Set([
  'www',
  'api',
  'app',
  'admin',
  'portal',
  'hml',
  'dev',
  'staging',
  'static',
  'assets',
  'mail',
  'smtp',
  'status',
  'docs',
  'help',
  'suporte',
  'blog',
  'cdn',
]);

function slugify(name) {
  let slug = String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_LENGTH)
    .replace(/-+$/g, '');
  if (slug.length < MIN_LENGTH) slug = slug ? `${slug}-org` : 'org';
  return slug;
}

function uniqueSlug(name, taken) {
  const base = slugify(name);
  if (!RESERVED.has(base) && !taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const trimmed = base
      .slice(0, MAX_LENGTH - suffix.length)
      .replace(/-+$/g, '');
    const candidate = `${trimmed}${suffix}`;
    if (!RESERVED.has(candidate) && !taken.has(candidate)) return candidate;
  }
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'organizations',
        'slug',
        { type: Sequelize.STRING(MAX_LENGTH), allowNull: true },
        { transaction },
      );

      const [rows] = await queryInterface.sequelize.query(
        'SELECT id, name FROM organizations ORDER BY created_at ASC, id ASC',
        { transaction },
      );
      const taken = new Set();
      for (const row of rows) {
        const slug = uniqueSlug(row.name, taken);
        taken.add(slug);
        await queryInterface.sequelize.query(
          'UPDATE organizations SET slug = :slug WHERE id = :id',
          { replacements: { slug, id: row.id }, transaction },
        );
      }

      await queryInterface.changeColumn(
        'organizations',
        'slug',
        { type: Sequelize.STRING(MAX_LENGTH), allowNull: false },
        { transaction },
      );
      // uuid-ossp is enabled by the first migrations
      await queryInterface.sequelize.query(
        `ALTER TABLE organizations ALTER COLUMN slug
           SET DEFAULT ('org-' || substr(replace(uuid_generate_v4()::text, '-', ''), 1, 12))`,
        { transaction },
      );
      await queryInterface.addIndex('organizations', ['slug'], {
        name: 'organizations_slug_unique',
        unique: true,
        transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex(
        'organizations',
        'organizations_slug_unique',
        { transaction },
      );
      await queryInterface.removeColumn('organizations', 'slug', {
        transaction,
      });
    });
  },
};
