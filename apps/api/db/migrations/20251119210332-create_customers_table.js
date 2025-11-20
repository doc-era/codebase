'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customers', {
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
      email: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      phone: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      document: {
        type: Sequelize.STRING(50),
        allowNull: true,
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
      metadata: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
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
    await queryInterface.addIndex('customers', ['organization_id'], {
      name: 'customers_organization_id_idx',
    });

    await queryInterface.addIndex('customers', ['is_active'], {
      name: 'customers_is_active_idx',
    });

    await queryInterface.addIndex('customers', ['deleted_at'], {
      name: 'customers_deleted_at_idx',
    });

    await queryInterface.addIndex('customers', ['created_by_member_id'], {
      name: 'customers_created_by_member_id_idx',
    });

    // Add unique constraints (partial indexes for nullable fields)
    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX customers_organization_email_unique 
      ON customers(organization_id, email) 
      WHERE email IS NOT NULL;
      `,
    );

    await queryInterface.sequelize.query(
      `
      CREATE UNIQUE INDEX customers_organization_document_unique 
      ON customers(organization_id, document) 
      WHERE document IS NOT NULL;
      `,
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('customers');
  },
};
