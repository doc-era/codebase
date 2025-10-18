'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('products', 'stripe_product_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });

    await queryInterface.addColumn('products', 'stripe_price_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });

    // Add index for faster lookups
    await queryInterface.addIndex('products', ['stripe_product_id'], {
      name: 'products_stripe_product_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'products',
      'products_stripe_product_id_idx',
    );
    await queryInterface.removeColumn('products', 'stripe_price_id');
    await queryInterface.removeColumn('products', 'stripe_product_id');
  },
};
