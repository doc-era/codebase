module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'audit_logs',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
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
            comment: 'Reference to the organization',
          },
          user_id: {
            type: Sequelize.UUID,
            allowNull: true,
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            comment: 'Reference to the user who performed the action',
          },
          member_id: {
            type: Sequelize.UUID,
            allowNull: true,
            references: {
              model: 'organization_members',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            comment: 'Reference to the organization member',
          },
          action: {
            type: Sequelize.STRING(50),
            allowNull: false,
            comment: 'Type of action performed',
          },
          resource_type: {
            type: Sequelize.STRING(50),
            allowNull: false,
            comment: 'Type of resource affected',
          },
          resource_id: {
            type: Sequelize.UUID,
            allowNull: true,
            comment: 'ID of the resource affected',
          },
          metadata: {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: {},
            comment: 'Additional metadata including before/after states',
          },
          ip_address: {
            type: Sequelize.STRING(45),
            allowNull: true,
            comment: 'IP address of the client',
          },
          user_agent: {
            type: Sequelize.TEXT,
            allowNull: true,
            comment: 'User agent string from the client',
          },
          geolocation: {
            type: Sequelize.JSONB,
            allowNull: true,
            comment: 'Geolocation data (country, city, coordinates)',
          },
          severity: {
            type: 'audit_severity_enum',
            allowNull: false,
            defaultValue: 'info',
            comment: 'Severity level of the action',
          },
          is_system_action: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            comment: 'Whether this was a system action (vs user action)',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
        },
        {
          transaction,
          comment: 'Immutable audit trail of all user and system actions',
        },
      );

      // Create indexes for efficient querying
      await queryInterface.addIndex('audit_logs', ['organization_id'], {
        name: 'audit_logs_organization_id_idx',
        transaction,
      });

      await queryInterface.addIndex('audit_logs', ['user_id'], {
        name: 'audit_logs_user_id_idx',
        transaction,
      });

      await queryInterface.addIndex('audit_logs', ['member_id'], {
        name: 'audit_logs_member_id_idx',
        transaction,
      });

      await queryInterface.addIndex('audit_logs', ['action'], {
        name: 'audit_logs_action_idx',
        transaction,
      });

      await queryInterface.addIndex('audit_logs', ['resource_type'], {
        name: 'audit_logs_resource_type_idx',
        transaction,
      });

      await queryInterface.addIndex(
        'audit_logs',
        ['resource_type', 'resource_id'],
        {
          name: 'audit_logs_resource_idx',
          transaction,
        },
      );

      await queryInterface.addIndex('audit_logs', ['severity'], {
        name: 'audit_logs_severity_idx',
        transaction,
      });

      await queryInterface.addIndex('audit_logs', ['created_at'], {
        name: 'audit_logs_created_at_idx',
        transaction,
      });

      // Composite indexes for common query patterns
      await queryInterface.addIndex(
        'audit_logs',
        ['organization_id', 'created_at'],
        {
          name: 'audit_logs_org_created_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'audit_logs',
        ['organization_id', 'member_id', 'created_at'],
        {
          name: 'audit_logs_org_member_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'audit_logs',
        ['organization_id', 'action', 'created_at'],
        {
          name: 'audit_logs_org_action_idx',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop all indexes
      const indexes = [
        'audit_logs_organization_id_idx',
        'audit_logs_user_id_idx',
        'audit_logs_member_id_idx',
        'audit_logs_action_idx',
        'audit_logs_resource_type_idx',
        'audit_logs_resource_idx',
        'audit_logs_severity_idx',
        'audit_logs_created_at_idx',
        'audit_logs_org_created_idx',
        'audit_logs_org_member_idx',
        'audit_logs_org_action_idx',
      ];

      for (const indexName of indexes) {
        await queryInterface.removeIndex('audit_logs', indexName, {
          transaction,
        });
      }

      // Drop the table
      await queryInterface.dropTable('audit_logs', { transaction });
    });
  },
};
