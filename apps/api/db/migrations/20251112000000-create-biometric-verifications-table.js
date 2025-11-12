'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for verification status
    await queryInterface.sequelize.query(`
      CREATE TYPE biometric_verification_status AS ENUM (
        'pending',
        'completed',
        'expired',
        'failed'
      );
    `);

    await queryInterface.createTable('biometric_verifications', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      token: {
        type: Sequelize.STRING(512),
        allowNull: false,
        unique: true,
        comment: 'Unique token for QR code access',
      },
      document_photo_file_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'storage_files',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Reference to document photo in storage',
      },
      selfie_photo_file_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'storage_files',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Reference to selfie photo in storage',
      },
      similarity_score: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
        comment: 'AWS Rekognition similarity score (0-100)',
      },
      confidence_score: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
        comment: 'AWS Rekognition confidence score (0-100)',
      },
      is_match: {
        type: Sequelize.BOOLEAN,
        allowNull: true,
        comment: 'Whether faces match based on thresholds',
      },
      verification_status: {
        type: 'biometric_verification_status',
        allowNull: false,
        defaultValue: 'pending',
      },
      used_at: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'When verification was completed (single-use token)',
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: 'Token expiration timestamp',
      },
      rekognition_response: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Full AWS Rekognition API response',
      },
      ip_address: {
        type: Sequelize.STRING(45),
        allowNull: true,
        comment: 'IP address of verification request',
      },
      user_agent: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'User agent of verification request',
      },
      notification_sent: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether websocket notification was sent (future use)',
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
    await queryInterface.addIndex('biometric_verifications', ['token'], {
      name: 'biometric_verifications_token_idx',
      unique: true,
    });

    await queryInterface.addIndex('biometric_verifications', ['verification_status'], {
      name: 'biometric_verifications_status_idx',
    });

    await queryInterface.addIndex('biometric_verifications', ['expires_at'], {
      name: 'biometric_verifications_expires_at_idx',
    });

    await queryInterface.addIndex('biometric_verifications', ['used_at'], {
      name: 'biometric_verifications_used_at_idx',
    });

    await queryInterface.addIndex('biometric_verifications', ['document_photo_file_id'], {
      name: 'biometric_verifications_document_photo_idx',
    });

    await queryInterface.addIndex('biometric_verifications', ['selfie_photo_file_id'], {
      name: 'biometric_verifications_selfie_photo_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('biometric_verifications');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS biometric_verification_status;');
  },
};

