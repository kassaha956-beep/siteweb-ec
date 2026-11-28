const { pool } = require('./db');
const { DEFAULT_ROLES } = require('../config/permissions');

let ensuredPromise = null;

/**
 * Idempotently upgrades existing databases with RBAC tables/columns
 * (roles table + role_id, role_label, permissions on admins) and seeds default role policies.
 */
async function ensureRbacSchema() {
  if (ensuredPromise) return ensuredPromise;

  ensuredPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`roles\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(80) NOT NULL UNIQUE,
        \`slug\` VARCHAR(100) NOT NULL UNIQUE,
        \`description\` VARCHAR(255) DEFAULT NULL,
        \`permissions\` LONGTEXT NOT NULL,
        \`is_system\` TINYINT(1) NOT NULL DEFAULT 0,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX \`idx_role_slug\` (\`slug\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [cols] = await pool.query('SHOW COLUMNS FROM `admins`');
    const colNames = new Set(cols.map((c) => c.Field));

    // Allow 'worker' in role enum alongside superadmin, admin, editor
    await pool.query(`
      ALTER TABLE \`admins\`
      MODIFY COLUMN \`role\` ENUM('superadmin', 'admin', 'editor', 'worker') NOT NULL DEFAULT 'worker'
    `);

    if (!colNames.has('role_id')) {
      await pool.query(`
        ALTER TABLE \`admins\`
        ADD COLUMN \`role_id\` INT NULL DEFAULT NULL AFTER \`role\`
      `);
    }

    if (!colNames.has('role_label')) {
      await pool.query(`
        ALTER TABLE \`admins\`
        ADD COLUMN \`role_label\` VARCHAR(80) NOT NULL DEFAULT 'Administrateur' AFTER \`role_id\`
      `);
    }

    if (!colNames.has('permissions')) {
      await pool.query(`
        ALTER TABLE \`admins\`
        ADD COLUMN \`permissions\` LONGTEXT NULL DEFAULT NULL AFTER \`role_label\`
      `);
    }

    // Ensure superadmin rows have clear role_label
    await pool.query(`
      UPDATE \`admins\`
      SET \`role_label\` = 'Super Administrateur'
      WHERE \`role\` = 'superadmin' AND (\`role_label\` IS NULL OR \`role_label\` = '' OR \`role_label\` = 'Administrateur')
    `);

    // Seed default role templates if missing
    for (const role of DEFAULT_ROLES) {
      await pool.query(
        `INSERT INTO \`roles\` (name, slug, description, permissions, is_system)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           description = VALUES(description),
           permissions = IF(is_system = 1, VALUES(permissions), permissions)`,
        [role.name, role.slug, role.description, JSON.stringify(role.permissions), role.is_system]
      );
    }
  })().catch((err) => {
    ensuredPromise = null;
    console.error('RBAC schema initialization failed:', err.message);
    throw err;
  });

  return ensuredPromise;
}

module.exports = {
  ensureRbacSchema,
};
