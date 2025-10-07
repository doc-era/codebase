module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Enable UUID extension if not already enabled
      await queryInterface.sequelize.query(
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
        { transaction },
      );

      await queryInterface.createTable(
        'users',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          email: {
            type: Sequelize.STRING(255),
            allowNull: false,
            unique: true,
            validate: {
              isEmail: true,
            },
          },
          password: {
            type: Sequelize.STRING(255),
            allowNull: false,
            comment: 'Hashed password using bcrypt',
          },
          firstName: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'first_name',
            validate: {
              len: [2, 100],
            },
          },
          lastName: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'last_name',
            validate: {
              len: [2, 100],
            },
          },
          phone: {
            type: Sequelize.STRING(20),
            allowNull: true,
            unique: true,
            validate: {
              is: /^[\+]?[1-9][\d]{0,15}$/,
            },
          },
          dateOfBirth: {
            type: Sequelize.DATEONLY,
            allowNull: true,
            field: 'date_of_birth',
            validate: {
              isDate: true,
              isBefore: new Date().toISOString().split('T')[0], // Must be in the past
            },
          },
          emailVerifiedAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'email_verified_at',
          },
          phoneVerifiedAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'phone_verified_at',
          },
          isActive: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            field: 'is_active',
          },
          lastLoginAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'last_login_at',
          },
          emailVerificationToken: {
            type: Sequelize.STRING(255),
            allowNull: true,
            field: 'email_verification_token',
          },
          emailVerificationExpiresAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'email_verification_expires_at',
          },
          passwordResetToken: {
            type: Sequelize.STRING(255),
            allowNull: true,
            field: 'password_reset_token',
          },
          passwordResetExpiresAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'password_reset_expires_at',
          },
          phoneVerificationToken: {
            type: Sequelize.STRING(6),
            allowNull: true,
            field: 'phone_verification_token',
            validate: {
              len: [6, 6],
              isNumeric: true,
            },
          },
          phoneVerificationExpiresAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'phone_verification_expires_at',
          },
          failedLoginAttempts: {
            type: Sequelize.INTEGER,
            allowNull: false,
            defaultValue: 0,
            field: 'failed_login_attempts',
            validate: {
              min: 0,
              max: 10,
            },
          },
          lockedUntil: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'locked_until',
          },
          timezone: {
            type: Sequelize.STRING(50),
            allowNull: true,
            defaultValue: 'UTC',
            validate: {
              isIn: [
                'UTC',
                'America/New_York',
                'America/Chicago',
                'America/Denver',
                'America/Los_Angeles',
                'Europe/London',
                'Europe/Paris',
                'Europe/Berlin',
                'Asia/Tokyo',
                'Asia/Shanghai',
                'Australia/Sydney',
              ],
            },
          },
          language: {
            type: Sequelize.STRING(5),
            allowNull: true,
            defaultValue: 'en',
            validate: {
              isIn: ['en', 'pt', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh'],
            },
          },
          profileImageUrl: {
            type: Sequelize.STRING(500),
            allowNull: true,
            field: 'profile_image_url',
            validate: {
              isUrl: true,
            },
          },
          metadata: {
            type: Sequelize.JSONB,
            allowNull: true,
            defaultValue: {},
            comment: 'Additional user metadata and preferences',
          },
          createdAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'created_at',
          },
          updatedAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'updated_at',
          },
          deletedAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'deleted_at',
          },
        },
        {
          transaction,
          comment:
            'Users table with comprehensive authentication and profile data',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('users', ['email'], {
        unique: true,
        name: 'users_email_unique',
        transaction,
      });

      await queryInterface.addIndex('users', ['phone'], {
        unique: true,
        name: 'users_phone_unique',
        transaction,
      });

      await queryInterface.addIndex('users', ['is_active'], {
        name: 'users_is_active_idx',
        transaction,
      });

      await queryInterface.addIndex('users', ['created_at'], {
        name: 'users_created_at_idx',
        transaction,
      });

      await queryInterface.addIndex('users', ['email_verification_token'], {
        name: 'users_email_verification_token_idx',
        transaction,
      });

      await queryInterface.addIndex('users', ['password_reset_token'], {
        name: 'users_password_reset_token_idx',
        transaction,
      });

      await queryInterface.addIndex('users', ['phone_verification_token'], {
        name: 'users_phone_verification_token_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.Sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex('users', 'users_email_unique', {
        transaction,
      });
      await queryInterface.removeIndex('users', 'users_phone_unique', {
        transaction,
      });
      await queryInterface.removeIndex('users', 'users_is_active_idx', {
        transaction,
      });
      await queryInterface.removeIndex('users', 'users_created_at_idx', {
        transaction,
      });
      await queryInterface.removeIndex(
        'users',
        'users_email_verification_token_idx',
        { transaction },
      );
      await queryInterface.removeIndex(
        'users',
        'users_password_reset_token_idx',
        { transaction },
      );
      await queryInterface.removeIndex(
        'users',
        'users_phone_verification_token_idx',
        { transaction },
      );

      // Drop the table
      await queryInterface.dropTable('users', { transaction });
    });
  },
};
