'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('signature_reminder_sent', {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
          allowNull: false,
        },
        signature_request_signer_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'signature_request_signers',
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
      }, { transaction });

      // Add indexes for faster queries
      await queryInterface.addIndex(
        'signature_reminder_sent',
        ['signature_request_signer_id'],
        {
          name: 'signature_reminder_sent_signer_id_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'signature_reminder_sent',
        ['sent_at'],
        {
          name: 'signature_reminder_sent_sent_at_idx',
          transaction,
        },
      );
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_reminder_sent');
  },
};

