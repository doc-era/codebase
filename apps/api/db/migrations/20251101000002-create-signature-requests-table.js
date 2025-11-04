'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for signature request status
    await queryInterface.sequelize.query(`
      CREATE TYPE signature_request_status AS ENUM (
        'pending',
        'in_progress',
        'completed',
        'cancelled',
        'expired'
      );
    `);

    // Create enum for signature flow type
    await queryInterface.sequelize.query(`
      CREATE TYPE signature_flow_type AS ENUM (
        'sequential',
        'parallel'
      );
    `);

    await queryInterface.createTable('signature_requests', {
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
        onDelete: 'RESTRICT',
      },
      requested_by_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      status: {
        type: 'signature_request_status',
        allowNull: false,
        defaultValue: 'pending',
      },
      flow_type: {
        type: 'signature_flow_type',
        allowNull: false,
        defaultValue: 'parallel',
      },
      message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      completed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancelled_by_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      cancellation_reason: {
        type: Sequelize.TEXT,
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

    // Add indexes
    await queryInterface.addIndex('signature_requests', ['organization_id'], {
      name: 'signature_requests_organization_id_idx',
    });

    await queryInterface.addIndex('signature_requests', ['document_id'], {
      name: 'signature_requests_document_id_idx',
    });

    await queryInterface.addIndex('signature_requests', ['document_version_id'], {
      name: 'signature_requests_document_version_id_idx',
    });

    await queryInterface.addIndex('signature_requests', ['status'], {
      name: 'signature_requests_status_idx',
    });

    await queryInterface.addIndex('signature_requests', ['requested_by_user_id'], {
      name: 'signature_requests_requested_by_user_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_requests');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS signature_request_status;');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS signature_flow_type;');
  },
};

