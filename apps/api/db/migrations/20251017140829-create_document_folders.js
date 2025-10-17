'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_folders', {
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
      parent_folder_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_folders',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      created_by_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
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
    });

    // Add indexes
    await queryInterface.addIndex('document_folders', ['organization_id'], {
      name: 'document_folders_organization_id_idx',
    });

    await queryInterface.addIndex('document_folders', ['parent_folder_id'], {
      name: 'document_folders_parent_folder_id_idx',
    });

    await queryInterface.addIndex('document_folders', ['name'], {
      name: 'document_folders_name_idx',
    });

    // Add unique constraint: organization_id + parent_folder_id + name
    await queryInterface.addConstraint('document_folders', {
      fields: ['organization_id', 'parent_folder_id', 'name'],
      type: 'unique',
      name: 'document_folders_org_parent_name_unique',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_folders');
  },
};
