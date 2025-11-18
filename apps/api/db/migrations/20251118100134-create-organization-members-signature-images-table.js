'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('organization_members_signature_images', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      organization_member_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organization_members',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      signature_image_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'signature_images',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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

    // Add unique constraint
    await queryInterface.addConstraint(
      'organization_members_signature_images',
      {
        fields: ['organization_member_id', 'signature_image_id'],
        type: 'unique',
        name: 'org_members_sig_images_unique',
      },
    );

    // Add indexes
    await queryInterface.addIndex(
      'organization_members_signature_images',
      ['organization_member_id'],
      {
        name: 'org_members_sig_images_member_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_members_signature_images',
      ['signature_image_id'],
      {
        name: 'org_members_sig_images_sig_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_members_signature_images',
      ['is_active'],
      {
        name: 'org_members_sig_images_is_active_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('organization_members_signature_images');
  },
};
