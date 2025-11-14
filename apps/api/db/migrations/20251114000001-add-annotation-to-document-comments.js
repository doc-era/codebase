'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('document_comments', 'annotation', {
      type: Sequelize.JSONB,
      allowNull: true,
      defaultValue: null,
      comment:
        'PDF annotation data with page number, rectangles, and selected text',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('document_comments', 'annotation');
  },
};
