module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'product_files',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          product_id: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'product_id',
            references: {
              model: 'products',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
            comment: 'Product this file belongs to',
          },
          file_id: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'file_id',
            references: {
              model: 'storage_files',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
            comment: 'Storage file reference',
          },
          file_order: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
            field: 'file_order',
            comment: 'Order of files for display (0-based)',
          },
          is_primary: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'is_primary',
            comment: 'Whether this is the primary/main image',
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
          comment:
            'Many-to-many relationship between products and storage files',
        },
      );

      // Add indexes
      await queryInterface.addIndex('product_files', ['product_id'], {
        name: 'product_files_product_id_idx',
        transaction,
      });

      await queryInterface.addIndex('product_files', ['file_id'], {
        name: 'product_files_file_id_idx',
        transaction,
      });

      await queryInterface.addIndex(
        'product_files',
        ['product_id', 'file_order'],
        {
          name: 'product_files_product_order_idx',
          transaction,
        },
      );

      await queryInterface.addIndex('product_files', ['is_primary'], {
        name: 'product_files_is_primary_idx',
        transaction,
      });

      // Add unique constraint to prevent duplicate file assignments
      await queryInterface.addIndex(
        'product_files',
        ['product_id', 'file_id'],
        {
          unique: true,
          name: 'product_files_product_file_unique',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex(
        'product_files',
        'product_files_product_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'product_files',
        'product_files_file_id_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'product_files',
        'product_files_product_order_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'product_files',
        'product_files_is_primary_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'product_files',
        'product_files_product_file_unique',
        {
          transaction,
        },
      );
      await queryInterface.dropTable('product_files', { transaction });
    });
  },
};
