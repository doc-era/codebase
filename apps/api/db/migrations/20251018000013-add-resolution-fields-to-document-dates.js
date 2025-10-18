'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add resolution fields to document_dates table
    await queryInterface.addColumn('document_dates', 'resolved', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });

    await queryInterface.addColumn('document_dates', 'resolved_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await queryInterface.addColumn('document_dates', 'resolved_by_user_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await queryInterface.addColumn('document_dates', 'resolution_notes', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    // Add composite index for efficient queries
    await queryInterface.addIndex(
      'document_dates',
      ['document_id', 'resolved'],
      {
        name: 'document_dates_document_id_resolved_idx',
      },
    );

    // Add index for resolved_by_user_id
    await queryInterface.addIndex('document_dates', ['resolved_by_user_id'], {
      name: 'document_dates_resolved_by_user_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove indexes
    await queryInterface.removeIndex(
      'document_dates',
      'document_dates_document_id_resolved_idx',
    );
    await queryInterface.removeIndex(
      'document_dates',
      'document_dates_resolved_by_user_id_idx',
    );

    // Remove columns
    await queryInterface.removeColumn('document_dates', 'resolution_notes');
    await queryInterface.removeColumn('document_dates', 'resolved_by_user_id');
    await queryInterface.removeColumn('document_dates', 'resolved_at');
    await queryInterface.removeColumn('document_dates', 'resolved');
  },
};
