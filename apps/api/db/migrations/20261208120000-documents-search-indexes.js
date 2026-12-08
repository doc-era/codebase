/**
 * Full-text search on documents (SearchDocumentsUseCase) filters with
 *   to_tsvector('portuguese', name)
 *   to_tsvector('portuguese', COALESCE(description, ''))
 * so each expression gets a GIN index; Postgres combines them with a
 * BitmapOr. The expressions must stay identical to the ones in the query.
 *
 * document_comments_document_id_comment_number_idx duplicated the unique
 * partial index on the same columns. MAX(comment_number) per document can use
 * the unique one (Postgres adds the IS NOT NULL condition for MIN/MAX).
 *
 * CONCURRENTLY so production writes are not blocked; sequelize-cli does not
 * wrap migrations in a transaction, which CONCURRENTLY requires.
 */
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      `CREATE INDEX CONCURRENTLY IF NOT EXISTS documents_name_fts_idx
         ON documents USING GIN (to_tsvector('portuguese', name))`,
    );
    await queryInterface.sequelize.query(
      `CREATE INDEX CONCURRENTLY IF NOT EXISTS documents_description_fts_idx
         ON documents USING GIN (to_tsvector('portuguese', COALESCE(description, '')))`,
    );
    await queryInterface.sequelize.query(
      'DROP INDEX CONCURRENTLY IF EXISTS document_comments_document_id_comment_number_idx',
    );
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.query(
      `CREATE INDEX CONCURRENTLY IF NOT EXISTS document_comments_document_id_comment_number_idx
         ON document_comments (document_id, comment_number)`,
    );
    await queryInterface.sequelize.query(
      'DROP INDEX CONCURRENTLY IF EXISTS documents_description_fts_idx',
    );
    await queryInterface.sequelize.query(
      'DROP INDEX CONCURRENTLY IF EXISTS documents_name_fts_idx',
    );
  },
};
