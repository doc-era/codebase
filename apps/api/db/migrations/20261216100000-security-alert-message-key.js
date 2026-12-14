'use strict';

/**
 * Security alert descriptions as a catalog key (pt-BR + en).
 *
 * - security_alerts.description_key / description_params: the `audit.alerts.*`
 *   key and ICU params a description was rendered from, so the web shows it in
 *   the viewer's language. Old rows keep only the stored (Portuguese) text.
 *   `description` is still written as the fallback.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const opts = { transaction };
      await queryInterface.addColumn(
        'security_alerts',
        'description_key',
        { type: Sequelize.STRING(255), allowNull: true },
        opts,
      );
      await queryInterface.addColumn(
        'security_alerts',
        'description_params',
        { type: Sequelize.JSONB, allowNull: true },
        opts,
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const opts = { transaction };
      await queryInterface.removeColumn(
        'security_alerts',
        'description_params',
        opts,
      );
      await queryInterface.removeColumn(
        'security_alerts',
        'description_key',
        opts,
      );
    });
  },
};
