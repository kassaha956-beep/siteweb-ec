const { pool } = require('./db');

let ensuredPromise = null;

const DEFAULT_COUNTRIES = [
  { name: 'Algérie', slug: 'algerie', code: 'DZ' },
  { name: 'France', slug: 'france', code: 'FR' },
  { name: 'Corée du Sud', slug: 'coree-du-sud', code: 'KR' },
  { name: 'Maroc', slug: 'maroc', code: 'MA' },
  { name: 'Japon', slug: 'japon', code: 'JP' },
  { name: 'Italie', slug: 'italie', code: 'IT' },
  { name: 'Espagne', slug: 'espagne', code: 'ES' },
  { name: 'Suisse', slug: 'suisse', code: 'CH' },
  { name: 'Turquie', slug: 'turquie', code: 'TR' },
  { name: 'États-Unis', slug: 'etats-unis', code: 'US' },
  { name: 'Allemagne', slug: 'allemagne', code: 'DE' },
  { name: 'Royaume-Uni', slug: 'royaume-uni', code: 'GB' },
];

const DEFAULT_BODY_PARTS = [
  { name: 'Visage', slug: 'visage' },
  { name: 'Corps', slug: 'corps' },
  { name: 'Cheveux', slug: 'cheveux' },
  { name: 'Yeux', slug: 'yeux' },
  { name: 'Lèvres', slug: 'levres' },
  { name: 'Mains & Ongles', slug: 'mains-et-ongles' },
  { name: 'Pieds', slug: 'pieds' },
  { name: 'Cou & Décolleté', slug: 'cou-et-decollete' },
  { name: 'Cheveux & Corps', slug: 'cheveux-et-corps' },
  { name: 'Tout le corps', slug: 'tout-le-corps' },
];

/**
 * Idempotently adds origin_country and body_part attributes to products
 * along with lookup tables for countries and body parts.
 */
async function ensureCatalogAttributesSchema() {
  if (ensuredPromise) return ensuredPromise;

  ensuredPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_countries\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL UNIQUE,
        \`slug\` VARCHAR(120) NOT NULL UNIQUE,
        \`code\` VARCHAR(10) DEFAULT NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_body_parts\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL UNIQUE,
        \`slug\` VARCHAR(120) NOT NULL UNIQUE,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [cols] = await pool.query('SHOW COLUMNS FROM `products`');
    const colNames = new Set(cols.map((c) => c.Field));

    if (!colNames.has('origin_country')) {
      await pool.query(`
        ALTER TABLE \`products\`
        ADD COLUMN \`origin_country\` VARCHAR(100) NULL DEFAULT NULL AFTER \`category_id\`,
        ADD INDEX \`idx_product_country\` (\`origin_country\`)
      `);
    }

    if (!colNames.has('body_part')) {
      await pool.query(`
        ALTER TABLE \`products\`
        ADD COLUMN \`body_part\` VARCHAR(100) NULL DEFAULT NULL AFTER \`origin_country\`,
        ADD INDEX \`idx_product_body_part\` (\`body_part\`)
      `);
    }

    for (const c of DEFAULT_COUNTRIES) {
      await pool.query(
        `INSERT INTO \`product_countries\` (name, slug, code, is_active)
         VALUES (?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE code = COALESCE(code, VALUES(code))`,
        [c.name, c.slug, c.code]
      );
    }

    for (const bp of DEFAULT_BODY_PARTS) {
      await pool.query(
        `INSERT INTO \`product_body_parts\` (name, slug, is_active)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [bp.name, bp.slug]
      );
    }

    // Backfill sensible defaults for initial seeded products only if null
    await pool.query(`UPDATE products SET origin_country = 'Algérie', body_part = 'Visage' WHERE id IN (1, 3, 5) AND origin_country IS NULL AND body_part IS NULL`);
    await pool.query(`UPDATE products SET origin_country = 'France', body_part = 'Visage' WHERE id IN (2, 4) AND origin_country IS NULL AND body_part IS NULL`);
    await pool.query(`UPDATE products SET origin_country = 'Algérie', body_part = 'Corps' WHERE id = 6 AND origin_country IS NULL AND body_part IS NULL`);
    await pool.query(`UPDATE products SET origin_country = 'France', body_part = 'Cheveux & Corps' WHERE id = 7 AND origin_country IS NULL AND body_part IS NULL`);
    await pool.query(`UPDATE products SET origin_country = 'Algérie', body_part = 'Visage' WHERE id = 8 AND origin_country IS NULL AND body_part IS NULL`);
  })().catch((err) => {
    ensuredPromise = null;
    console.error('Catalog attributes schema warning:', err.message);
    throw err;
  });

  return ensuredPromise;
}

module.exports = {
  ensureCatalogAttributesSchema,
};
