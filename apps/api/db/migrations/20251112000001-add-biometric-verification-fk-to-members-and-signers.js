'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add biometric_verification_id to organization_members
    await queryInterface.addColumn('organization_members', 'biometric_verification_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'biometric_verifications',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Reference to biometric verification record',
    });

    // Add index for organization_members
    await queryInterface.addIndex('organization_members', ['biometric_verification_id'], {
      name: 'organization_members_biometric_verification_idx',
    });

    // Add biometric_verification_id to signature_request_signers
    await queryInterface.addColumn('signature_request_signers', 'biometric_verification_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'biometric_verifications',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Reference to biometric verification record',
    });

    // Add index for signature_request_signers
    await queryInterface.addIndex('signature_request_signers', ['biometric_verification_id'], {
      name: 'signature_request_signers_biometric_verification_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove indexes first
    await queryInterface.removeIndex(
      'organization_members',
      'organization_members_biometric_verification_idx'
    );
    await queryInterface.removeIndex(
      'signature_request_signers',
      'signature_request_signers_biometric_verification_idx'
    );

    // Remove columns
    await queryInterface.removeColumn('organization_members', 'biometric_verification_id');
    await queryInterface.removeColumn('signature_request_signers', 'biometric_verification_id');
  },
};

