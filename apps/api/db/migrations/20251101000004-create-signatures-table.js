'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for authentication method
    await queryInterface.sequelize.query(`
      CREATE TYPE signature_auth_method AS ENUM (
        'email_password',
        'certificate'
      );
    `);

    await queryInterface.createTable('signatures', {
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
      signer_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'signature_request_signers',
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
        comment: 'User who signed (NULL for external users)',
      },
      authentication_method: {
        type: 'signature_auth_method',
        allowNull: false,
        defaultValue: 'email_password',
      },
      certificate_id: {
        type: Sequelize.UUID,
        allowNull: true,
        comment: 'Future: reference to user certificate table',
      },
      ip_address: {
        type: Sequelize.STRING(45),
        allowNull: true,
        comment: 'IP address from which signature was made (IPv4 or IPv6)',
      },
      user_agent: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Browser/client user agent',
      },
      geolocation: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Optional geolocation data (country, city, etc)',
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Additional signature metadata',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add indexes
    await queryInterface.addIndex('signatures', ['signature_request_id'], {
      name: 'signatures_request_id_idx',
    });

    await queryInterface.addIndex('signatures', ['signer_id'], {
      name: 'signatures_signer_id_idx',
      unique: true, // Each signer can only sign once
    });

    await queryInterface.addIndex('signatures', ['user_id'], {
      name: 'signatures_user_id_idx',
    });

    await queryInterface.addIndex('signatures', ['created_at'], {
      name: 'signatures_created_at_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signatures');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS signature_auth_method;');
  },
};

