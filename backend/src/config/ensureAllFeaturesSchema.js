const { pool } = require('./db');
const { ensureOrderNotificationsTrigger } = require('./ensureOrderNotificationsTrigger');

let ensuredPromise = null;

/**
 * Idempotently upgrades the live database schema for:
 * - Stop-desk delivery tariffs (`wilayas.stop_desk_fee`, `orders.delivery_type`, `deliveries.delivery_type`)
 * - Product variants (`product_variants`, `order_items.variant_id`, `order_items.variant_label`)
 * - Verified customer reviews (`product_reviews`)
 * - Worker order assignments (`order_assignments`)
 * - Activity audit logs (`activity_logs`)
 * - Low-stock MySQL trigger (`trg_notify_low_stock`)
 */
async function ensureAllFeaturesSchema() {
  if (ensuredPromise) return ensuredPromise;

  ensuredPromise = (async () => {
    await ensureOrderNotificationsTrigger();

    // 1. Stop-desk delivery columns
    const [wilayaCols] = await pool.query('SHOW COLUMNS FROM `wilayas`');
    if (!wilayaCols.some((c) => c.Field === 'stop_desk_fee')) {
      await pool.query(`
        ALTER TABLE \`wilayas\`
        ADD COLUMN \`stop_desk_fee\` DECIMAL(10,2) NOT NULL DEFAULT 400.00 AFTER \`delivery_fee\`
      `);
      await pool.query(`
        UPDATE \`wilayas\`
        SET \`stop_desk_fee\` = GREATEST(200.00, \`delivery_fee\` - 200.00)
      `);
    }

    const [orderCols] = await pool.query('SHOW COLUMNS FROM `orders`');
    if (!orderCols.some((c) => c.Field === 'delivery_type')) {
      await pool.query(`
        ALTER TABLE \`orders\`
        ADD COLUMN \`delivery_type\` ENUM('home', 'stop_desk') NOT NULL DEFAULT 'home' AFTER \`wilaya_id\`
      `);
    }

    const [deliveryCols] = await pool.query('SHOW COLUMNS FROM `deliveries`');
    if (!deliveryCols.some((c) => c.Field === 'delivery_type')) {
      await pool.query(`
        ALTER TABLE \`deliveries\`
        ADD COLUMN \`delivery_type\` ENUM('home', 'stop_desk') NOT NULL DEFAULT 'home' AFTER \`wilaya_id\`
      `);
    }

    // 2. Product Variants table + order_items variant columns
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_variants\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`product_id\` INT NOT NULL,
        \`label\` VARCHAR(100) NOT NULL,
        \`sku\` VARCHAR(100) DEFAULT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`discount_price\` DECIMAL(10,2) DEFAULT NULL,
        \`stock_quantity\` INT NOT NULL DEFAULT 0,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        INDEX \`idx_variant_product\` (\`product_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [oiCols] = await pool.query('SHOW COLUMNS FROM `order_items`');
    const oiColNames = new Set(oiCols.map((c) => c.Field));
    if (!oiColNames.has('variant_id')) {
      await pool.query(`
        ALTER TABLE \`order_items\`
        ADD COLUMN \`variant_id\` INT NULL DEFAULT NULL AFTER \`product_id\`,
        ADD COLUMN \`variant_label\` VARCHAR(100) NULL DEFAULT NULL AFTER \`product_name\`
      `);
    }

    // 3. Verified Product Reviews
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_reviews\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`product_id\` INT NOT NULL,
        \`order_id\` INT NOT NULL,
        \`order_reference\` VARCHAR(40) NOT NULL,
        \`reviewer_name\` VARCHAR(120) NOT NULL,
        \`reviewer_phone\` VARCHAR(30) NOT NULL,
        \`skin_type\` VARCHAR(60) DEFAULT NULL,
        \`rating\` TINYINT NOT NULL,
        \`comment\` TEXT NOT NULL,
        \`is_verified\` TINYINT(1) NOT NULL DEFAULT 1,
        \`is_approved\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        UNIQUE KEY \`uq_review_order_product\` (\`order_id\`, \`product_id\`),
        INDEX \`idx_review_product\` (\`product_id\`, \`is_approved\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 4. Worker Order Assignments
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`order_assignments\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`order_id\` INT NOT NULL UNIQUE,
        \`worker_id\` INT NOT NULL,
        \`assigned_by_type\` ENUM('admin', 'worker') NOT NULL DEFAULT 'admin',
        \`assigned_by_id\` INT NOT NULL,
        \`assigned_by_name\` VARCHAR(120) NOT NULL,
        \`notes\` VARCHAR(255) DEFAULT NULL,
        \`assigned_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (\`worker_id\`) REFERENCES \`workers\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        INDEX \`idx_assignment_worker\` (\`worker_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 5. Activity Audit Logs
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`activity_logs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`actor_type\` ENUM('admin', 'worker', 'system') NOT NULL DEFAULT 'admin',
        \`actor_id\` INT DEFAULT NULL,
        \`actor_name\` VARCHAR(120) NOT NULL,
        \`action\` VARCHAR(80) NOT NULL,
        \`entity\` VARCHAR(60) NOT NULL,
        \`entity_id\` INT DEFAULT NULL,
        \`details\` VARCHAR(500) DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX \`idx_activity_created\` (\`created_at\`),
        INDEX \`idx_activity_entity\` (\`entity\`, \`entity_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 6. Extend order_notifications for low_stock trigger alerts
    const [notifCols] = await pool.query('SHOW COLUMNS FROM `order_notifications`');
    const notifColNames = new Set(notifCols.map((c) => c.Field));
    if (!notifColNames.has('notif_type')) {
      await pool.query(`
        ALTER TABLE \`order_notifications\`
        MODIFY COLUMN \`order_id\` INT NULL DEFAULT NULL,
        MODIFY COLUMN \`order_reference\` VARCHAR(40) NULL DEFAULT NULL,
        ADD COLUMN \`notif_type\` ENUM('new_order', 'low_stock') NOT NULL DEFAULT 'new_order' AFTER \`id\`,
        ADD COLUMN \`product_id\` INT NULL DEFAULT NULL AFTER \`order_reference\`
      `);
    }

    const [lowStockTriggers] = await pool.query(
      `SELECT TRIGGER_NAME
       FROM INFORMATION_SCHEMA.TRIGGERS
       WHERE TRIGGER_SCHEMA = DATABASE()
         AND TRIGGER_NAME = 'trg_notify_low_stock'`
    );

    if (lowStockTriggers.length === 0) {
      await pool.query(`
        CREATE TRIGGER \`trg_notify_low_stock\`
        AFTER UPDATE ON \`products\`
        FOR EACH ROW
        INSERT INTO \`order_notifications\` (
          \`notif_type\`,
          \`order_id\`,
          \`order_reference\`,
          \`product_id\`,
          \`recipient_type\`,
          \`recipient_id\`,
          \`title\`,
          \`message\`
        )
        SELECT
          'low_stock',
          NULL,
          NULL,
          NEW.id,
          'admin',
          a.id,
          IF(NEW.stock_quantity <= 0, CONCAT('Rupture de stock : ', NEW.name), CONCAT('Stock faible : ', NEW.name)),
          CONCAT('Il reste ', NEW.stock_quantity, ' unité(s) pour "', NEW.name, '"')
        FROM \`admins\` a
        WHERE a.is_active = 1
          AND ((NEW.stock_quantity < 10 AND OLD.stock_quantity >= 10) OR (NEW.stock_quantity <= 0 AND OLD.stock_quantity > 0))
        UNION ALL
        SELECT
          'low_stock',
          NULL,
          NULL,
          NEW.id,
          'worker',
          w.id,
          IF(NEW.stock_quantity <= 0, CONCAT('Rupture de stock : ', NEW.name), CONCAT('Stock faible : ', NEW.name)),
          CONCAT('Il reste ', NEW.stock_quantity, ' unité(s) pour "', NEW.name, '"')
        FROM \`workers\` w
        WHERE w.is_active = 1
          AND ((NEW.stock_quantity < 10 AND OLD.stock_quantity >= 10) OR (NEW.stock_quantity <= 0 AND OLD.stock_quantity > 0))
      `);
    }
  })().catch((err) => {
    ensuredPromise = null;
    console.error('Schema upgrade warning:', err.message);
    throw err;
  });

  return ensuredPromise;
}

module.exports = {
  ensureAllFeaturesSchema,
};
