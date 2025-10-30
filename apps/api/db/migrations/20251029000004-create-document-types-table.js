'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_types', {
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
        type: Sequelize.STRING,
        allowNull: false,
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

    // Add index on organizationId for performance
    await queryInterface.addIndex('document_types', ['organization_id'], {
      name: 'document_types_organization_id_idx',
    });

    // Add unique constraint on (organizationId, name)
    await queryInterface.addConstraint('document_types', {
      fields: ['organization_id', 'name'],
      type: 'unique',
      name: 'document_types_organization_name_unique',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_types');
  },
};
