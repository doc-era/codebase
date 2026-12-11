'use strict';

/**
 * i18n foundation (pt-BR + en).
 *
 * - users.language: every existing user gets 'pt-BR' (the old 'en' default was
 *   never exposed); NOT NULL, default 'pt-BR'.
 * - organizations.default_language / timezone: org-wide content language and
 *   IANA time zone.
 * - customers.language / signature_request_signers.language: nullable, null =
 *   the organization's default.
 * - notifications.message_key / message_params: catalog key + ICU params a
 *   notification was rendered from (old rows keep only stored text).
 * - organization_permission_sets.system_key: which default set a row is,
 *   backfilled from the default names (pt and legacy English).
 * - CHECK constraints keep every language column within the supported locales.
 */
const LOCALES = ['pt-BR', 'en'];
const list = (values) => values.map((v) => `'${v}'`).join(', ');

const LANGUAGE_COLUMNS = [
  { table: 'users', column: 'language' },
  { table: 'organizations', column: 'default_language' },
  { table: 'customers', column: 'language' },
  { table: 'signature_request_signers', column: 'language' },
];
const checkName = ({ table, column }) => `${table}_${column}_chk`;

const SYSTEM_KEYS = {
  owner: ['Proprietário', 'Owner'],
  admin: ['Administrador', 'Admin'],
  viewer: ['Visualizador'],
  editor: ['Editor'],
  member: ['Member'],
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const opts = { transaction };

      await queryInterface.sequelize.query(
        `UPDATE users SET language = 'pt-BR';`,
        opts,
      );
      await queryInterface.changeColumn(
        'users',
        'language',
        { type: Sequelize.STRING(5), allowNull: false, defaultValue: 'pt-BR' },
        opts,
      );

      await queryInterface.addColumn(
        'organizations',
        'default_language',
        { type: Sequelize.STRING(5), allowNull: false, defaultValue: 'pt-BR' },
        opts,
      );
      await queryInterface.addColumn(
        'organizations',
        'timezone',
        {
          type: Sequelize.STRING(50),
          allowNull: false,
          defaultValue: 'America/Sao_Paulo',
        },
        opts,
      );
      await queryInterface.addColumn(
        'customers',
        'language',
        { type: Sequelize.STRING(5), allowNull: true },
        opts,
      );
      await queryInterface.addColumn(
        'signature_request_signers',
        'language',
        { type: Sequelize.STRING(5), allowNull: true },
        opts,
      );
      await queryInterface.addColumn(
        'notifications',
        'message_key',
        { type: Sequelize.STRING(255), allowNull: true },
        opts,
      );
      await queryInterface.addColumn(
        'notifications',
        'message_params',
        { type: Sequelize.JSONB, allowNull: true },
        opts,
      );
      await queryInterface.addColumn(
        'organization_permission_sets',
        'system_key',
        { type: Sequelize.STRING(30), allowNull: true },
        opts,
      );

      for (const target of LANGUAGE_COLUMNS) {
        await queryInterface.sequelize.query(
          `ALTER TABLE ${target.table} ADD CONSTRAINT ${checkName(target)} CHECK (${target.column} IN (${list(LOCALES)}));`,
          opts,
        );
      }

      for (const [key, names] of Object.entries(SYSTEM_KEYS)) {
        await queryInterface.sequelize.query(
          `UPDATE organization_permission_sets SET system_key = :key WHERE name IN (:names);`,
          { ...opts, replacements: { key, names } },
        );
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const opts = { transaction };

      for (const target of LANGUAGE_COLUMNS) {
        await queryInterface.sequelize.query(
          `ALTER TABLE ${target.table} DROP CONSTRAINT IF EXISTS ${checkName(target)};`,
          opts,
        );
      }

      await queryInterface.removeColumn(
        'organization_permission_sets',
        'system_key',
        opts,
      );
      await queryInterface.removeColumn(
        'notifications',
        'message_params',
        opts,
      );
      await queryInterface.removeColumn('notifications', 'message_key', opts);
      await queryInterface.removeColumn(
        'signature_request_signers',
        'language',
        opts,
      );
      await queryInterface.removeColumn('customers', 'language', opts);
      await queryInterface.removeColumn('organizations', 'timezone', opts);
      await queryInterface.removeColumn(
        'organizations',
        'default_language',
        opts,
      );

      await queryInterface.changeColumn(
        'users',
        'language',
        { type: Sequelize.STRING(5), allowNull: true, defaultValue: 'en' },
        opts,
      );
    });
  },
};
