module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add soft delete fields to documents
    await queryInterface.addColumn('documents', 'deleted_at', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('documents', 'deleted_by_member_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'organization_members',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // Add soft delete fields to document_folders
    await queryInterface.addColumn('document_folders', 'deleted_at', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('document_folders', 'deleted_by_member_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'organization_members',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // Add soft delete fields to document_versions
    await queryInterface.addColumn('document_versions', 'deleted_at', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('document_versions', 'deleted_by_user_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // Add indexes for performance
    await queryInterface.addIndex('documents', ['deleted_at'], {
      name: 'documents_deleted_at_idx',
    });

    await queryInterface.addIndex('document_folders', ['deleted_at'], {
      name: 'document_folders_deleted_at_idx',
    });

    await queryInterface.addIndex('document_versions', ['deleted_at'], {
      name: 'document_versions_deleted_at_idx',
    });
  },

  down: async (queryInterface) => {
    await queryInterface.removeIndex('documents', 'documents_deleted_at_idx');
    await queryInterface.removeIndex(
      'document_folders',
      'document_folders_deleted_at_idx',
    );
    await queryInterface.removeIndex(
      'document_versions',
      'document_versions_deleted_at_idx',
    );

    await queryInterface.removeColumn('documents', 'deleted_by_member_id');
    await queryInterface.removeColumn('documents', 'deleted_at');
    await queryInterface.removeColumn(
      'document_folders',
      'deleted_by_member_id',
    );
    await queryInterface.removeColumn('document_folders', 'deleted_at');
    await queryInterface.removeColumn(
      'document_versions',
      'deleted_by_user_id',
    );
    await queryInterface.removeColumn('document_versions', 'deleted_at');
  },
};
