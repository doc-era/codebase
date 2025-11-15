'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add comment_number column (nullable initially for backfill)
    await queryInterface.addColumn('document_comments', 'comment_number', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });

    // Backfill existing comments with sequential numbers per document
    // Only root comments (parent_comment_id IS NULL) get numbers
    await queryInterface.sequelize.query(`
      WITH numbered_comments AS (
        SELECT 
          id,
          ROW_NUMBER() OVER (PARTITION BY document_id ORDER BY created_at ASC) as comment_num
        FROM document_comments
        WHERE parent_comment_id IS NULL
      )
      UPDATE document_comments
      SET comment_number = numbered_comments.comment_num
      FROM numbered_comments
      WHERE document_comments.id = numbered_comments.id;
    `);

    // Now make it NOT NULL since all existing comments have numbers
    await queryInterface.changeColumn('document_comments', 'comment_number', {
      type: Sequelize.INTEGER,
      allowNull: true, // Keep nullable because replies don't have numbers
    });

    // Add unique index on (document_id, comment_number) to ensure uniqueness
    // Only for root comments (where comment_number is not null)
    await queryInterface.addIndex(
      'document_comments',
      ['document_id', 'comment_number'],
      {
        name: 'document_comments_document_id_comment_number_unique',
        unique: true,
        where: {
          comment_number: {
            [Sequelize.Op.ne]: null,
          },
        },
      },
    );

    // Add index for efficient MAX query
    await queryInterface.addIndex(
      'document_comments',
      ['document_id', 'comment_number'],
      {
        name: 'document_comments_document_id_comment_number_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    // Remove indexes
    await queryInterface.removeIndex(
      'document_comments',
      'document_comments_document_id_comment_number_unique',
    );
    await queryInterface.removeIndex(
      'document_comments',
      'document_comments_document_id_comment_number_idx',
    );

    // Remove column
    await queryInterface.removeColumn('document_comments', 'comment_number');
  },
};
