'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create ENUM type for certificate_type
    await queryInterface.sequelize.query(`
      CREATE TYPE enum_user_certificates_certificate_type AS ENUM ('A1', 'A3', 'UNKNOWN');
    `);

    // Create user_certificates table
    await queryInterface.createTable('user_certificates', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      certificate_data: {
        type: Sequelize.TEXT,
        allowNull: false,
        comment: 'Encrypted P12/PFX certificate in base64',
      },
      certificate_password: {
        type: Sequelize.TEXT,
        allowNull: false,
        comment: 'Encrypted certificate password',
      },
      certificate_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      certificate_type: {
        type: 'enum_user_certificates_certificate_type',
        allowNull: false,
        defaultValue: 'UNKNOWN',
      },
      subject_name: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      issuer_name: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      valid_from: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      valid_until: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      is_valid: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      serial_number: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
        comment: 'Additional certificate metadata (e-CPF, e-CNPJ, etc)',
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

    // Create indexes
    await queryInterface.addIndex('user_certificates', ['user_id'], {
      name: 'user_certificates_user_id_idx',
    });

    await queryInterface.addIndex('user_certificates', ['is_valid'], {
      name: 'user_certificates_is_valid_idx',
    });

    await queryInterface.addIndex('user_certificates', ['valid_until'], {
      name: 'user_certificates_valid_until_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    // Drop indexes
    await queryInterface.removeIndex(
      'user_certificates',
      'user_certificates_user_id_idx',
    );
    await queryInterface.removeIndex(
      'user_certificates',
      'user_certificates_is_valid_idx',
    );
    await queryInterface.removeIndex(
      'user_certificates',
      'user_certificates_valid_until_idx',
    );

    // Drop table
    await queryInterface.dropTable('user_certificates');

    // Drop ENUM type
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS enum_user_certificates_certificate_type;
    `);
  },
};
