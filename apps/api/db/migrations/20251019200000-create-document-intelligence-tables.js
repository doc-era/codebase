'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create document_contents table
    await queryInterface.createTable('document_contents', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      document_version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      extracted_text: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      ocr_status: {
        type: Sequelize.STRING(50),
        allowNull: false,
        defaultValue: 'pending',
      },
      ocr_confidence: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
      },
      page_count: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      language: {
        type: Sequelize.STRING(10),
        allowNull: true,
        defaultValue: 'pt-BR',
      },
      error_message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      processed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      processing_time_ms: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    // Create index for OCR status
    await queryInterface.addIndex('document_contents', ['ocr_status'], {
      name: 'document_contents_status_idx',
    });

    // Create GIN index for full-text search
    await queryInterface.sequelize.query(`
      CREATE INDEX document_contents_text_search_idx 
        ON document_contents 
        USING GIN (to_tsvector('portuguese', COALESCE(extracted_text, '')));
    `);

    // Create ocr_usage_records table
    await queryInterface.createTable('ocr_usage_records', {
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
      document_version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      page_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      processed_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      billing_period_start: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      billing_period_end: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      synced_to_stripe: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      synced_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    // Create indexes for ocr_usage_records
    await queryInterface.addIndex(
      'ocr_usage_records',
      ['organization_id', 'billing_period_start', 'billing_period_end'],
      {
        name: 'ocr_usage_organization_period_idx',
      },
    );

    await queryInterface.addIndex(
      'ocr_usage_records',
      ['synced_to_stripe', 'organization_id'],
      {
        name: 'ocr_usage_stripe_sync_idx',
      },
    );
  },

  down: async (queryInterface, Sequelize) => {
    // Drop indexes first
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS document_contents_text_search_idx;',
    );
    await queryInterface.removeIndex(
      'document_contents',
      'document_contents_status_idx',
    );
    await queryInterface.removeIndex(
      'ocr_usage_records',
      'ocr_usage_organization_period_idx',
    );
    await queryInterface.removeIndex(
      'ocr_usage_records',
      'ocr_usage_stripe_sync_idx',
    );

    // Drop tables
    await queryInterface.dropTable('ocr_usage_records');
    await queryInterface.dropTable('document_contents');
  },
};
