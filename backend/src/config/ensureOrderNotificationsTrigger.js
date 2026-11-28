const { pool } = require('./db');

let ensuredPromise = null;

/**
 * Idempotently ensures `order_notifications` table and `trg_notify_new_order`
 * database trigger exist in MySQL without wiping existing data.
 */
async function ensureOrderNotificationsTrigger() {
  if (ensuredPromise) return ensuredPromise;

  ensuredPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`order_notifications\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`order_id\` INT NOT NULL,
        \`order_reference\` VARCHAR(40) NOT NULL,
        \`recipient_type\` ENUM('admin', 'worker') NOT NULL,
        \`recipient_id\` INT NOT NULL,
        \`title\` VARCHAR(150) NOT NULL,
        \`message\` VARCHAR(500) NOT NULL,
        \`is_read\` TINYINT(1) NOT NULL DEFAULT 0,
        \`read_at\` DATETIME DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        INDEX \`idx_notif_recipient\` (\`recipient_type\`, \`recipient_id\`, \`is_read\`, \`created_at\`),
        INDEX \`idx_notif_order\` (\`order_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [existingTriggers] = await pool.query(
      `SELECT TRIGGER_NAME
       FROM INFORMATION_SCHEMA.TRIGGERS
       WHERE TRIGGER_SCHEMA = DATABASE()
         AND TRIGGER_NAME = 'trg_notify_new_order'`
    );

    if (existingTriggers.length === 0) {
      await pool.query(`
        CREATE TRIGGER \`trg_notify_new_order\`
        AFTER INSERT ON \`orders\`
        FOR EACH ROW
        INSERT INTO \`order_notifications\` (
          \`order_id\`,
          \`order_reference\`,
          \`recipient_type\`,
          \`recipient_id\`,
          \`title\`,
          \`message\`
        )
        SELECT
          NEW.id,
          NEW.order_reference,
          'admin',
          a.id,
          CONCAT('Nouvelle commande ', NEW.order_reference),
          CONCAT(NEW.full_name, ' — ', FORMAT(NEW.total_amount, 0), ' DA')
        FROM \`admins\` a
        WHERE a.is_active = 1
        UNION ALL
        SELECT
          NEW.id,
          NEW.order_reference,
          'worker',
          w.id,
          CONCAT('Nouvelle commande ', NEW.order_reference),
          CONCAT(NEW.full_name, ' — ', FORMAT(NEW.total_amount, 0), ' DA')
        FROM \`workers\` w
        WHERE w.is_active = 1
      `);
    }
  })().catch((err) => {
    ensuredPromise = null;
    console.error('Order notification trigger setup warning:', err.message);
    throw err;
  });

  return ensuredPromise;
}

module.exports = {
  ensureOrderNotificationsTrigger,
};
