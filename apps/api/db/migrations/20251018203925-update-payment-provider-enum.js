'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add 'stripe' value to the payment_provider enum type
    await queryInterface.sequelize.query(`
      ALTER TYPE "payment_provider" ADD VALUE 'stripe';
    `);
  },

  async down(queryInterface, Sequelize) {
    // Note: PostgreSQL doesn't support removing enum values directly
    // You would need to recreate the enum type if you need to remove the value
    // For now, this is a no-op in the down migration
    console.log(
      'Cannot remove enum value in PostgreSQL. Manual intervention required if needed.',
    );
  },
};
