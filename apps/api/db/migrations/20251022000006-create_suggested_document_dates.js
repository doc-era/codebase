'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Create suggested_date_status_enum
      await queryInterface.sequelize.query(
        `CREATE TYPE suggested_date_status_enum AS ENUM ('pending', 'accepted', 'rejected');`,
        { transaction },
      );

      // Create suggested_document_dates table
      await queryInterface.createTable(
        'suggested_document_dates',
        {
          id: {
            type: Sequelize.UUID,
            defaultValue: Sequelize.UUIDV4,
            primaryKey: true,
            allowNull: false,
          },
          document_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'documents',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          document_version_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'document_versions',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          suggested_date: {
            type: Sequelize.DATEONLY,
            allowNull: false,
          },
          label_suggestion: {
            type: Sequelize.STRING(255),
            allowNull: false,
          },
          context_text: {
            type: Sequelize.TEXT,
            allowNull: true,
          },
          confidence_score: {
            type: Sequelize.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0.5,
          },
          status: {
            type: 'suggested_date_status_enum',
            allowNull: false,
            defaultValue: 'pending',
          },
          rejected_reason: {
            type: Sequelize.TEXT,
            allowNull: true,
          },
          accepted_at: {
            type: Sequelize.DATE,
            allowNull: true,
          },
          accepted_by_user_id: {
            type: Sequelize.UUID,
            allowNull: true,
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          updated_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        { transaction },
      );

      // Create indexes
      await queryInterface.addIndex(
        'suggested_document_dates',
        ['document_id'],
        {
          name: 'suggested_document_dates_document_id_idx',
          transaction,
        },
      );

      await queryInterface.addIndex('suggested_document_dates', ['status'], {
        name: 'suggested_document_dates_status_idx',
        transaction,
      });

      await queryInterface.addIndex(
        'suggested_document_dates',
        ['suggested_date'],
        {
          name: 'suggested_document_dates_suggested_date_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'suggested_document_dates',
        ['document_version_id'],
        {
          name: 'suggested_document_dates_document_version_id_idx',
          transaction,
        },
      );

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  down: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      await queryInterface.dropTable('suggested_document_dates', {
        transaction,
      });

      await queryInterface.sequelize.query(
        `DROP TYPE IF EXISTS suggested_date_status_enum;`,
        { transaction },
      );

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
