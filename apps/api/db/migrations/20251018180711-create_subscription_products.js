'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('subscription_products', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      subscription_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'subscriptions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      product_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'products',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      quantity: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      added_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      removed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Add indexes
    await queryInterface.addIndex(
      'subscription_products',
      ['subscription_id'],
      {
        name: 'subscription_products_subscription_id_idx',
      },
    );

    await queryInterface.addIndex('subscription_products', ['product_id'], {
      name: 'subscription_products_product_id_idx',
    });

    // Add unique constraint: subscription_id + product_id where removed_at IS NULL
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX subscription_products_unique_active 
      ON subscription_products (subscription_id, product_id) 
      WHERE removed_at IS NULL;
    `);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('subscription_products');
  },
};
