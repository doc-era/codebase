'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_comments', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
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
        allowNull: true,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      author_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      parent_comment_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_comments',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      is_resolved: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      resolved_by_member_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      resolved_at: {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null,
      },
      mentions: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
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

    // Add indexes for performance
    await queryInterface.addIndex('document_comments', ['document_id'], {
      name: 'document_comments_document_id_idx',
    });

    await queryInterface.addIndex('document_comments', ['author_member_id'], {
      name: 'document_comments_author_member_id_idx',
    });

    await queryInterface.addIndex('document_comments', ['parent_comment_id'], {
      name: 'document_comments_parent_comment_id_idx',
    });

    await queryInterface.addIndex(
      'document_comments',
      ['document_version_id'],
      {
        name: 'document_comments_document_version_id_idx',
      },
    );

    await queryInterface.addIndex('document_comments', ['created_at'], {
      name: 'document_comments_created_at_idx',
    });

    await queryInterface.addIndex(
      'document_comments',
      ['document_id', 'is_resolved'],
      {
        name: 'document_comments_document_id_is_resolved_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_comments');
  },
};
