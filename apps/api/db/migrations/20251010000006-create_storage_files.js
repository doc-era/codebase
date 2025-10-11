module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'storage_files',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          key: {
            type: Sequelize.STRING(500),
            allowNull: false,
            unique: true,
            comment: 'S3 object key',
          },
          url: {
            type: Sequelize.STRING(1000),
            allowNull: false,
            comment: 'Public URL of the file',
          },
          original_filename: {
            type: Sequelize.STRING(255),
            allowNull: true,
            comment: 'Original filename when uploaded',
          },
          mime_type: {
            type: Sequelize.STRING(100),
            allowNull: false,
            comment: 'MIME type of the file',
          },
          size: {
            type: Sequelize.INTEGER,
            allowNull: false,
            comment: 'File size in bytes',
          },
          folder: {
            type: Sequelize.STRING(200),
            allowNull: false,
            comment: 'S3 folder path',
          },
          uploaded_by: {
            type: Sequelize.UUID,
            allowNull: true,
            field: 'uploaded_by',
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            comment: 'User who uploaded the file',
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
          comment: 'Storage files uploaded to S3',
        },
      );

      // Add indexes
      await queryInterface.addIndex('storage_files', ['key'], {
        unique: true,
        name: 'storage_files_key_unique',
        transaction,
      });

      await queryInterface.addIndex('storage_files', ['uploaded_by'], {
        name: 'storage_files_uploaded_by_idx',
        transaction,
      });

      await queryInterface.addIndex('storage_files', ['created_at'], {
        name: 'storage_files_created_at_idx',
        transaction,
      });

      await queryInterface.addIndex('storage_files', ['folder'], {
        name: 'storage_files_folder_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex(
        'storage_files',
        'storage_files_key_unique',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'storage_files',
        'storage_files_uploaded_by_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'storage_files',
        'storage_files_created_at_idx',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'storage_files',
        'storage_files_folder_idx',
        {
          transaction,
        },
      );
      await queryInterface.dropTable('storage_files', { transaction });
    });
  },
};
