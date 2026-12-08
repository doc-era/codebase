// Runs inside the API container (see create-admin.sh): creates an admin with the
// "Super Admin" permission set. Receives a bcrypt hash, never the password.
const { randomUUID } = require('node:crypto');
const { Sequelize, QueryTypes } = require('sequelize');

const env = process.env;
const db = new Sequelize(env.DATABASE_NAME, env.DATABASE_USERNAME, env.DATABASE_PASSWORD, {
  host: env.DATABASE_HOST,
  port: Number(env.DATABASE_PORT),
  dialect: 'postgres',
  logging: false,
  dialectOptions:
    env.DATABASE_SSL === 'false' ? {} : { ssl: { require: true, rejectUnauthorized: false } },
});

async function main() {
  const { ADMIN_EMAIL: email, ADMIN_FIRST_NAME: firstName, ADMIN_LAST_NAME: lastName } = env;
  const password = env.ADMIN_PASSWORD_HASH;

  await db.transaction(async (transaction) => {
    const one = async (sql, replacements) =>
      (await db.query(sql, { replacements, transaction, type: QueryTypes.SELECT }))[0];
    const run = (sql, replacements) => db.query(sql, { replacements, transaction });

    if (await one('SELECT id FROM admins WHERE email = :email', { email })) {
      throw new Error(`An admin with the email ${email} already exists`);
    }
    const set = await one("SELECT id FROM admin_permission_sets WHERE name = 'Super Admin'", {});
    if (!set) throw new Error('The "Super Admin" permission set is missing: run the migrations first');

    const adminId = randomUUID();
    await run(
      `INSERT INTO admins (id, email, password, first_name, last_name, is_active, created_at, updated_at)
       VALUES (:adminId, :email, :password, :firstName, :lastName, true, now(), now())`,
      { adminId, email, password, firstName, lastName },
    );
    await run(
      `INSERT INTO admins_permission_sets (id, admin_id, permission_set_id, created_at)
       VALUES (:id, :adminId, :setId, now())`,
      { id: randomUUID(), adminId, setId: set.id },
    );
  });
  console.log(`Created admin ${email} with the Super Admin permission set`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
