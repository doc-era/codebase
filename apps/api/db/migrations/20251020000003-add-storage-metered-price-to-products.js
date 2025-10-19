'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add storage_metered_price_id column to products table
    await queryInterface.addColumn('products', 'storage_metered_price_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
      comment: 'Stripe price ID for metered storage billing',
    });

    // Add index for efficient queries
    await queryInterface.addIndex('products', ['storage_metered_price_id'], {
      name: 'products_storage_metered_price_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'products',
      'products_storage_metered_price_id_idx',
    );
    await queryInterface.removeColumn('products', 'storage_metered_price_id');
  },
};
