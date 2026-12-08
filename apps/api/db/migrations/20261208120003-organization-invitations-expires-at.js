'use strict';

/**
 * Invitations now expire 7 days after they are sent. Existing invitations get
 * created_at + 7 days, so pending invitations older than a week become
 * expired right away.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('organization_invitations', 'expires_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.sequelize.query(
      "UPDATE organization_invitations SET expires_at = created_at + INTERVAL '7 days'",
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE organization_invitations ALTER COLUMN expires_at SET NOT NULL',
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('organization_invitations', 'expires_at');
  },
};
