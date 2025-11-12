'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create signature_batches table
    await queryInterface.createTable('signature_batches', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      created_by_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      total_documents: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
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
    });

    // Add indexes for signature_batches
    await queryInterface.addIndex('signature_batches', ['organization_id'], {
      name: 'signature_batches_organization_id_idx',
    });

    await queryInterface.addIndex('signature_batches', ['created_by_user_id'], {
      name: 'signature_batches_created_by_user_id_idx',
    });

    await queryInterface.addIndex('signature_batches', ['created_at'], {
      name: 'signature_batches_created_at_idx',
    });

    // Add batch_id column to signature_requests table
    await queryInterface.addColumn('signature_requests', 'batch_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'signature_batches',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // Add index on batch_id for faster lookups
    await queryInterface.addIndex('signature_requests', ['batch_id'], {
      name: 'signature_requests_batch_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove batch_id column and its index from signature_requests
    await queryInterface.removeIndex(
      'signature_requests',
      'signature_requests_batch_id_idx',
    );
    await queryInterface.removeColumn('signature_requests', 'batch_id');

    // Drop signature_batches table (indexes are dropped automatically)
    await queryInterface.dropTable('signature_batches');
  },
};
