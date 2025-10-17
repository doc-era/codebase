const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      // Define all permissions
      const permissions = [
        // Users
        {
          id: randomUUID(),
          name: 'users.view',
          description: 'View users',
          resource: 'users',
          action: 'view',
        },
        {
          id: randomUUID(),
          name: 'users.create',
          description: 'Create new users',
          resource: 'users',
          action: 'create',
        },
        {
          id: randomUUID(),
          name: 'users.edit',
          description: 'Edit existing users',
          resource: 'users',
          action: 'edit',
        },
        {
          id: randomUUID(),
          name: 'users.delete',
          description: 'Delete users',
          resource: 'users',
          action: 'delete',
        },
        // Admins
        {
          id: randomUUID(),
          name: 'admins.view',
          description: 'View administrators',
          resource: 'admins',
          action: 'view',
        },
        {
          id: randomUUID(),
          name: 'admins.create',
          description: 'Create new administrators',
          resource: 'admins',
          action: 'create',
        },
        {
          id: randomUUID(),
          name: 'admins.edit',
          description: 'Edit existing administrators',
          resource: 'admins',
          action: 'edit',
        },
        {
          id: randomUUID(),
          name: 'admins.delete',
          description: 'Delete administrators',
          resource: 'admins',
          action: 'delete',
        },
        // Permissions
        {
          id: randomUUID(),
          name: 'permissions.manage',
          description: 'Manage admin permission sets',
          resource: 'permissions',
          action: 'manage',
        },
      ];

      // Insert permissions
      await queryInterface.bulkInsert(
        'admin_permissions',
        permissions.map((p) => ({
          ...p,
          created_at: now,
          updated_at: now,
        })),
        { transaction },
      );

      // Define permission sets
      const superAdminSetId = randomUUID();
      const contentManagerSetId = randomUUID();
      const supportAgentSetId = randomUUID();

      const permissionSets = [
        {
          id: superAdminSetId,
          name: 'Super Admin',
          description: 'Full system access with all permissions',
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: contentManagerSetId,
          name: 'Content Manager',
          description:
            'Manage orders, menu, and chefs (no delete or admin management)',
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: supportAgentSetId,
          name: 'Support Agent',
          description: 'Read-only access to users and orders',
          is_active: true,
          created_at: now,
          updated_at: now,
        },
      ];

      // Insert permission sets
      await queryInterface.bulkInsert('admin_permission_sets', permissionSets, {
        transaction,
      });

      // Create permission set associations
      // Super Admin gets all permissions
      const superAdminPermissions = permissions.map((p) => ({
        id: randomUUID(),
        permission_set_id: superAdminSetId,
        permission_id: p.id,
        created_at: now,
      }));

      // Content Manager permissions
      const contentManagerPermissionNames = [];
      const contentManagerPermissions = permissions
        .filter((p) => contentManagerPermissionNames.includes(p.name))
        .map((p) => ({
          id: randomUUID(),
          permission_set_id: contentManagerSetId,
          permission_id: p.id,
          created_at: now,
        }));

      // Support Agent permissions (read-only)
      const supportAgentPermissionNames = [
        'users.view',
        'users.edit',
        'users.delete',
      ];
      const supportAgentPermissions = permissions
        .filter((p) => supportAgentPermissionNames.includes(p.name))
        .map((p) => ({
          id: randomUUID(),
          permission_set_id: supportAgentSetId,
          permission_id: p.id,
          created_at: now,
        }));

      // Insert all permission set associations
      await queryInterface.bulkInsert(
        'admin_permission_sets_permissions',
        [
          ...superAdminPermissions,
          ...contentManagerPermissions,
          ...supportAgentPermissions,
        ],
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Delete all associations first
      await queryInterface.bulkDelete(
        'admin_permission_sets_permissions',
        {},
        { transaction },
      );

      // Delete permission sets
      await queryInterface.bulkDelete(
        'admin_permission_sets',
        {},
        { transaction },
      );

      // Delete permissions
      await queryInterface.bulkDelete('admin_permissions', {}, { transaction });
    });
  },
};
