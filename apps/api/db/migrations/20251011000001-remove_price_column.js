'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Remove the price column
      await queryInterface.removeColumn('products', 'price', { transaction });

      // Make price_min NOT NULL
      await queryInterface.changeColumn(
        'products',
        'price_min',
        {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: false,
        },
        { transaction },
      );

      // Make price_max NOT NULL
      await queryInterface.changeColumn(
        'products',
        'price_max',
        {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: false,
        },
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Add price column back
      await queryInterface.addColumn(
        'products',
        'price',
        {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: false,
        },
        { transaction },
      );

      // Make price_min nullable again
      await queryInterface.changeColumn(
        'products',
        'price_min',
        {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: true,
        },
        { transaction },
      );

      // Make price_max nullable again
      await queryInterface.changeColumn(
        'products',
        'price_max',
        {
          type: Sequelize.DECIMAL(10, 2),
          allowNull: true,
        },
        { transaction },
      );
    });
  },
};
