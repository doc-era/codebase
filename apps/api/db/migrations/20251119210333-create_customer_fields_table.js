'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum type for customer field types
    await queryInterface.sequelize.query(
      `
      CREATE TYPE customer_field_type_enum AS ENUM (
        'text',
        'number',
        'date',
        'boolean',
        'select',
        'textarea'
      );
      `,
    );

    await queryInterface.createTable('customer_fields', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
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
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      key: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      type: {
        type: Sequelize.ENUM,
        values: ['text', 'number', 'date', 'boolean', 'select', 'textarea'],
        allowNull: false,
      },
      is_required: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      default_value: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      options: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      validation_rules: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      display_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_by_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Add indexes
    await queryInterface.addIndex('customer_fields', ['organization_id'], {
      name: 'customer_fields_organization_id_idx',
    });

    await queryInterface.addIndex('customer_fields', ['is_active'], {
      name: 'customer_fields_is_active_idx',
    });

    await queryInterface.addIndex('customer_fields', ['display_order'], {
      name: 'customer_fields_display_order_idx',
    });

    await queryInterface.addIndex('customer_fields', ['deleted_at'], {
      name: 'customer_fields_deleted_at_idx',
    });

    // Add unique constraint
    await queryInterface.addIndex(
      'customer_fields',
      ['organization_id', 'key'],
      {
        unique: true,
        name: 'customer_fields_organization_key_unique',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('customer_fields');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS customer_field_type_enum CASCADE;',
    );
  },
};
