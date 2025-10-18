'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('subscriptions', 'stripe_customer_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });

    // Add index for faster lookups
    await queryInterface.addIndex('subscriptions', ['stripe_customer_id'], {
      name: 'subscriptions_stripe_customer_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'subscriptions',
      'subscriptions_stripe_customer_id_idx',
    );
    await queryInterface.removeColumn('subscriptions', 'stripe_customer_id');
  },
};
