module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'products',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          user_id: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'user_id',
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
            comment: 'User who owns this product',
          },
          shopee_item_id: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'shopee_item_id',
            comment: 'Shopee item ID',
          },
          shopee_shop_id: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'shopee_shop_id',
            comment: 'Shopee shop ID',
          },
          product_name: {
            type: Sequelize.STRING(500),
            allowNull: false,
            field: 'product_name',
            comment: 'Product name from Shopee',
          },
          price: {
            type: Sequelize.DECIMAL(10, 2),
            allowNull: false,
            comment: 'Current price of the product',
          },
          price_min: {
            type: Sequelize.DECIMAL(10, 2),
            allowNull: true,
            field: 'price_min',
            comment: 'Minimum price from Shopee',
          },
          price_max: {
            type: Sequelize.DECIMAL(10, 2),
            allowNull: true,
            field: 'price_max',
            comment: 'Maximum price from Shopee',
          },
          product_link: {
            type: Sequelize.STRING(1000),
            allowNull: true,
            field: 'product_link',
            comment: 'Direct link to product on Shopee',
          },
          shopee_metadata: {
            type: Sequelize.JSONB,
            allowNull: false,
            field: 'shopee_metadata',
            defaultValue: {},
            comment: 'Full Shopee API response data',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'created_at',
          },
          updated_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'updated_at',
          },
        },
        {
          transaction,
          comment: 'Products imported from Shopee',
        },
      );

      // Add indexes
      await queryInterface.addIndex('products', ['user_id'], {
        name: 'products_user_id_idx',
        transaction,
      });

      await queryInterface.addIndex('products', ['shopee_item_id'], {
        name: 'products_shopee_item_id_idx',
        transaction,
      });

      await queryInterface.addIndex('products', ['created_at'], {
        name: 'products_created_at_idx',
        transaction,
      });

      // Add unique constraint to prevent duplicate products per user
      await queryInterface.addIndex('products', ['user_id', 'shopee_item_id'], {
        unique: true,
        name: 'products_user_shopee_item_unique',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('products', 'products_user_id_idx', {
        transaction,
      });
      await queryInterface.removeIndex(
        'products',
        'products_shopee_item_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex('products', 'products_created_at_idx', {
        transaction,
      });
      await queryInterface.removeIndex(
        'products',
        'products_user_shopee_item_unique',
        {
          transaction,
        },
      );
      await queryInterface.dropTable('products', { transaction });
    });
  },
};
