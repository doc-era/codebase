'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'document_date_notification_sent',
        {
          id: {
            type: Sequelize.UUID,
            defaultValue: Sequelize.UUIDV4,
            primaryKey: true,
            allowNull: false,
          },
          document_date_notification_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'document_date_notifications',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          document_date_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'document_dates',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          sent_to_user_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          sent_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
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

      // Add indexes for faster queries
      await queryInterface.addIndex(
        'document_date_notification_sent',
        ['document_date_notification_id'],
        {
          name: 'document_date_notification_sent_notification_id_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'document_date_notification_sent',
        ['document_date_id'],
        {
          name: 'document_date_notification_sent_date_id_idx',
          transaction,
        },
      );

      // Create an IMMUTABLE function to extract date from timestamp
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION date_only(timestamp with time zone)
        RETURNS date AS $$
          SELECT $1::date;
        $$ LANGUAGE SQL IMMUTABLE;
        `,
        { transaction },
      );

      // CRITICAL: Add unique constraint to prevent duplicate sends
      // This ensures that even if multiple API instances run the cron simultaneously,
      // each user will only receive one notification per day for each notification setting
      await queryInterface.sequelize.query(
        `
        CREATE UNIQUE INDEX document_date_notification_sent_unique_daily
        ON document_date_notification_sent (
          document_date_notification_id,
          sent_to_user_id,
          date_only(sent_at)
        );
        `,
        { transaction },
      );
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_date_notification_sent');

    // Drop the custom function
    await queryInterface.sequelize.query(
      'DROP FUNCTION IF EXISTS date_only(timestamp with time zone);',
    );
  },
};
