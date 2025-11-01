'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for signer status
    await queryInterface.sequelize.query(`
      CREATE TYPE signer_status AS ENUM (
        'pending',
        'signed',
        'declined'
      );
    `);

    await queryInterface.createTable('signature_request_signers', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      signature_request_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'signature_requests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'For organization members',
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
        comment: 'Email for both members and external users',
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
        comment: 'Display name of the signer',
      },
      is_external: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'True if signer is external (not an organization member)',
      },
      order: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Order for sequential flow (0-based)',
      },
      status: {
        type: 'signer_status',
        allowNull: false,
        defaultValue: 'pending',
      },
      access_token: {
        type: Sequelize.STRING(512),
        allowNull: true,
        comment: 'Secure token for external users to access signing page',
      },
      token_expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      signed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      declined_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      decline_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      notified_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Last time signer was notified',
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
    await queryInterface.addIndex('signature_request_signers', ['signature_request_id'], {
      name: 'signature_request_signers_request_id_idx',
    });

    await queryInterface.addIndex('signature_request_signers', ['user_id'], {
      name: 'signature_request_signers_user_id_idx',
    });

    await queryInterface.addIndex('signature_request_signers', ['email'], {
      name: 'signature_request_signers_email_idx',
    });

    await queryInterface.addIndex('signature_request_signers', ['access_token'], {
      name: 'signature_request_signers_access_token_idx',
    });

    await queryInterface.addIndex('signature_request_signers', ['status'], {
      name: 'signature_request_signers_status_idx',
    });

    // Add unique constraint for request_id + order (for sequential flow)
    await queryInterface.addIndex(
      'signature_request_signers',
      ['signature_request_id', 'order'],
      {
        name: 'signature_request_signers_request_order_idx',
        unique: false, // Not unique because parallel flow has multiple signers with same order
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_request_signers');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS signer_status;');
  },
};

