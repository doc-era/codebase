'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for access code type
    await queryInterface.sequelize.query(`
      CREATE TYPE access_code_type AS ENUM (
        'signing',
        'download'
      );
    `);

    await queryInterface.createTable('signature_access_codes', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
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
      access_code: {
        type: Sequelize.STRING(6),
        allowNull: false,
        comment: 'Six-digit numeric code for verification',
      },
      code_type: {
        type: 'access_code_type',
        allowNull: false,
        comment: 'Type of access: signing or download',
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: '1 hour for signing, 10 minutes for download',
      },
      used_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Timestamp when the code was used',
      },
      session_token: {
        type: Sequelize.STRING(512),
        allowNull: true,
        comment: 'Token generated after code verification for signing',
      },
      session_expires_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Expiration time for session token (15 minutes)',
      },
      session_used_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Timestamp when session token was used to execute signature',
      },
      ip_address: {
        type: Sequelize.STRING(45),
        allowNull: true,
        comment: 'IP address of the requester',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Create indexes
    await queryInterface.addIndex(
      'signature_access_codes',
      ['signer_id', 'code_type'],
      {
        name: 'signature_access_codes_signer_type_idx',
      },
    );

    await queryInterface.addIndex('signature_access_codes', ['access_code'], {
      name: 'signature_access_codes_code_idx',
    });

    await queryInterface.addIndex('signature_access_codes', ['expires_at'], {
      name: 'signature_access_codes_expires_idx',
    });

    await queryInterface.addIndex('signature_access_codes', ['session_token'], {
      name: 'signature_access_codes_session_token_idx',
      where: {
        session_token: {
          [Sequelize.Op.ne]: null,
        },
      },
    });

    // Add unique constraint for one unused code per signer per type
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX signature_access_codes_active_unique_idx
      ON signature_access_codes (signer_id, code_type)
      WHERE used_at IS NULL;
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_access_codes');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS access_code_type;',
    );
  },
};
