module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'security_alerts',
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
            comment: 'Reference to the user involved in the alert',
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
          alert_type: {
            type: 'security_alert_type_enum',
            allowNull: false,
            comment: 'Type of security alert',
          },
          description: {
            type: Sequelize.TEXT,
            allowNull: false,
            comment: 'Human-readable description of the alert',
          },
          severity: {
            type: 'security_alert_severity_enum',
            allowNull: false,
            defaultValue: 'medium',
            comment: 'Severity level of the alert',
          },
          metadata: {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: {},
            comment: 'Additional metadata about the alert',
          },
          resolved_at: {
            type: Sequelize.DATE,
            allowNull: true,
            comment: 'When the alert was resolved',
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
            comment: 'Member who resolved the alert',
          },
          resolution_notes: {
            type: Sequelize.TEXT,
            allowNull: true,
            comment: 'Notes about how the alert was resolved',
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
        },
        {
          transaction,
          comment: 'Security alerts for suspicious or anomalous behavior',
        },
      );

      // Create indexes for efficient querying
      await queryInterface.addIndex('security_alerts', ['organization_id'], {
        name: 'security_alerts_organization_id_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['user_id'], {
        name: 'security_alerts_user_id_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['member_id'], {
        name: 'security_alerts_member_id_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['alert_type'], {
        name: 'security_alerts_alert_type_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['severity'], {
        name: 'security_alerts_severity_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['resolved_at'], {
        name: 'security_alerts_resolved_idx',
        transaction,
      });

      await queryInterface.addIndex('security_alerts', ['created_at'], {
        name: 'security_alerts_created_at_idx',
        transaction,
      });

      // Composite indexes for common query patterns
      await queryInterface.addIndex(
        'security_alerts',
        ['organization_id', 'resolved_at'],
        {
          name: 'security_alerts_org_resolved_idx',
          transaction,
        },
      );

      await queryInterface.addIndex(
        'security_alerts',
        ['organization_id', 'severity', 'resolved_at'],
        {
          name: 'security_alerts_org_severity_idx',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop all indexes
      const indexes = [
        'security_alerts_organization_id_idx',
        'security_alerts_user_id_idx',
        'security_alerts_member_id_idx',
        'security_alerts_alert_type_idx',
        'security_alerts_severity_idx',
        'security_alerts_resolved_idx',
        'security_alerts_created_at_idx',
        'security_alerts_org_resolved_idx',
        'security_alerts_org_severity_idx',
      ];

      for (const indexName of indexes) {
        await queryInterface.removeIndex('security_alerts', indexName, {
          transaction,
        });
      }

      // Drop the table
      await queryInterface.dropTable('security_alerts', { transaction });
    });
  },
};
