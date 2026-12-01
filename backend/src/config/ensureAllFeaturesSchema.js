const { pool } = require('./db');
const { ensureOrderNotificationsTrigger } = require('./ensureOrderNotificationsTrigger');
const { ensureAlgeriaCities } = require('./ensureAlgeriaCities');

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
    await ensureAlgeriaCities();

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

    // 7. Product Packs (bundles containing multiple products)
    const [productCols] = await pool.query('SHOW COLUMNS FROM `products`');
    if (!productCols.some((c) => c.Field === 'is_pack')) {
      await pool.query(`
        ALTER TABLE \`products\`
        ADD COLUMN \`is_pack\` TINYINT(1) NOT NULL DEFAULT 0 AFTER \`is_featured\`
      `);
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`product_pack_items\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`pack_product_id\` INT NOT NULL,
        \`item_product_id\` INT NOT NULL,
        \`quantity\` INT NOT NULL DEFAULT 1,
        \`display_order\` INT NOT NULL DEFAULT 0,
        UNIQUE KEY \`uniq_pack_item\` (\`pack_product_id\`, \`item_product_id\`),
        INDEX \`idx_pack_item_lookup\` (\`item_product_id\`, \`pack_product_id\`),
        CONSTRAINT \`fk_pack_parent\` FOREIGN KEY (\`pack_product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_pack_child\` FOREIGN KEY (\`item_product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 8. Homepage Hero Banners
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`hero_banners\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`tag\` VARCHAR(120) NOT NULL DEFAULT '',
        \`title\` VARCHAR(255) NOT NULL,
        \`subtitle\` TEXT,
        \`cta_text\` VARCHAR(120) NOT NULL DEFAULT 'Découvrir',
        \`highlight\` VARCHAR(255) DEFAULT '',
        \`href\` VARCHAR(255) NOT NULL DEFAULT '/shop',
        \`image_url\` VARCHAR(500) NOT NULL,
        \`display_order\` INT NOT NULL DEFAULT 0,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [bannerCountRows] = await pool.query('SELECT COUNT(*) AS cnt FROM hero_banners');
    if (Number(bannerCountRows[0]?.cnt || 0) === 0) {
      await pool.query(`
        INSERT INTO hero_banners (tag, title, subtitle, cta_text, highlight, href, image_url, display_order, is_active) VALUES
        ('Nouvelle Collection Botanique', 'Révélez l’Éclat Naturel de Votre Peau', 'Des soins dermo-cosmétiques formulés avec des actifs botaniques purs, livrés partout en Algérie.', 'Découvrir la Boutique', 'Livraison 58 Wilayas • Paiement à la livraison', '/shop', 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=85', 1, 1),
        ('Sérums & Soins Visage', 'Hydratation Intense & Éclat Radieux', 'Acide hyaluronique pur, vitamine C stabilisée et extraits de rose bio pour une peau lumineuse.', 'Voir les Sérums', 'Formules testées dermatologiquement', '/shop?category=visage-serums', 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1200&q=85', 2, 1),
        ('Rituels Beauté BIYODO', 'Votre Routine Soin Complète', 'Composez votre rituel sur mesure adapté à votre type de peau et profitez de nos offres exclusives.', 'Explorer les Soins', 'Qualité Premium Algérie', '/shop?category=visage', 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1200&q=85', 3, 1)
      `);
    }

    // 9. Product Origin Countries
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`countries\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(120) NOT NULL,
        \`code\` VARCHAR(10) DEFAULT '',
        \`flag\` VARCHAR(16) DEFAULT '',
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [countryCountRows] = await pool.query('SELECT COUNT(*) AS cnt FROM countries');
    if (Number(countryCountRows[0]?.cnt || 0) === 0) {
      await pool.query(`
        INSERT INTO countries (name, code, flag, is_active) VALUES
        ('Algérie', 'DZ', '🇩🇿', 1),
        ('France', 'FR', '🇫🇷', 1),
        ('Corée du Sud', 'KR', '🇰🇷', 1),
        ('Turquie', 'TR', '🇹🇷', 1),
        ('Espagne', 'ES', '🇪🇸', 1),
        ('Maroc', 'MA', '🇲🇦', 1)
      `);
    }

    const [prodColsForCountry] = await pool.query('SHOW COLUMNS FROM `products`');
    if (!prodColsForCountry.some((c) => c.Field === 'country_id')) {
      await pool.query(`
        ALTER TABLE \`products\`
        ADD COLUMN \`country_id\` INT NULL AFTER \`category_id\`,
        ADD INDEX \`idx_products_country\` (\`country_id\`)
      `);
    }

    // 10. Supplier Purchases (Gestion des Achats)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`purchases\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`reference\` VARCHAR(60) NOT NULL UNIQUE,
        \`supplier_name\` VARCHAR(150) NOT NULL,
        \`supplier_phone\` VARCHAR(40) DEFAULT '',
        \`purchase_date\` DATE NOT NULL,
        \`status\` ENUM('received', 'pending', 'cancelled') NOT NULL DEFAULT 'received',
        \`total_amount\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        \`notes\` TEXT,
        \`admin_id\` INT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX \`idx_purchases_date\` (\`purchase_date\`),
        INDEX \`idx_purchases_status_date\` (\`status\`, \`purchase_date\`),
        INDEX \`idx_purchases_supplier\` (\`supplier_name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`purchase_items\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`purchase_id\` INT NOT NULL,
        \`product_id\` INT NOT NULL,
        \`product_name\` VARCHAR(255) NOT NULL,
        \`sku\` VARCHAR(100) DEFAULT '',
        \`quantity\` INT NOT NULL,
        \`unit_cost\` DECIMAL(12,2) NOT NULL,
        \`total_cost\` DECIMAL(12,2) NOT NULL,
        INDEX \`idx_purchase_items_purchase\` (\`purchase_id\`),
        INDEX \`idx_purchase_items_product\` (\`product_id\`),
        CONSTRAINT \`fk_purchase_items_purchase\` FOREIGN KEY (\`purchase_id\`) REFERENCES \`purchases\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 11. SEO Settings & Product Meta Fields
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`seo_settings\` (
        \`id\` INT PRIMARY KEY DEFAULT 1,
        \`site_title\` VARCHAR(255) NOT NULL DEFAULT 'LORA beauty | Maison de Beauté & Soins Botaniques en Algérie',
        \`site_description\` VARCHAR(500) NOT NULL DEFAULT 'Boutique en ligne officielle LORA beauty. Soins dermo-cosmétiques et packs beauté livrés dans les 58 wilayas d’Algérie.',
        \`site_keywords\` VARCHAR(500) DEFAULT 'cosmétiques algérie, soins visage, sérum, LORA beauty, beauté algérie',
        \`og_image\` VARCHAR(500) DEFAULT '',
        \`google_analytics_id\` VARCHAR(60) DEFAULT '',
        \`facebook_pixel_id\` VARCHAR(60) DEFAULT '',
        \`robots_index\` TINYINT(1) NOT NULL DEFAULT 1,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`INSERT IGNORE INTO seo_settings (id) VALUES (1)`);

    const [prodSeoCols] = await pool.query('SHOW COLUMNS FROM `products`');
    if (!prodSeoCols.some((c) => c.Field === 'meta_title')) {
      await pool.query(`ALTER TABLE \`products\` ADD COLUMN \`meta_title\` VARCHAR(255) DEFAULT ''`);
    }
    if (!prodSeoCols.some((c) => c.Field === 'meta_description')) {
      await pool.query(`ALTER TABLE \`products\` ADD COLUMN \`meta_description\` VARCHAR(500) DEFAULT ''`);
    }

    // 12. Call Center Confirmation Queue, Return Status & Phone Blacklist
    const [orderCallCols] = await pool.query('SHOW COLUMNS FROM `orders`');
    if (!orderCallCols.some((c) => c.Field === 'call_status')) {
      await pool.query(`
        ALTER TABLE \`orders\`
        ADD COLUMN \`call_status\` VARCHAR(40) NOT NULL DEFAULT 'none' AFTER \`status\`,
        ADD COLUMN \`call_attempts\` INT NOT NULL DEFAULT 0 AFTER \`call_status\`,
        ADD COLUMN \`last_call_at\` DATETIME NULL AFTER \`call_attempts\`,
        ADD INDEX \`idx_orders_call_status\` (\`call_status\`)
      `);
    }

    const statusCol = orderCallCols.find((c) => c.Field === 'status');
    if (statusCol && !String(statusCol.Type || '').includes('returned')) {
      await pool.query(`
        ALTER TABLE \`orders\`
        MODIFY COLUMN \`status\` ENUM('pending','confirmed','processing','shipped','delivered','cancelled','returned') NOT NULL DEFAULT 'pending'
      `);
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`phone_blacklist\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`phone\` VARCHAR(30) NOT NULL UNIQUE,
        \`reason\` VARCHAR(255) DEFAULT '',
        \`blocked_by\` VARCHAR(120) DEFAULT '',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 13. Product usage routine & key ingredients
    const [prodCols] = await pool.query('SHOW COLUMNS FROM `products`');
    const prodColNames = new Set(prodCols.map((c) => c.Field));
    if (!prodColNames.has('usage_routine')) {
      await pool.query('ALTER TABLE `products` ADD COLUMN `usage_routine` TEXT NULL');
    }
    if (!prodColNames.has('key_ingredients')) {
      await pool.query('ALTER TABLE `products` ADD COLUMN `key_ingredients` TEXT NULL');
    }

    // 14. Suppliers & unpaid balance tracking on purchases
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`suppliers\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(150) NOT NULL,
        \`phone\` VARCHAR(40) DEFAULT '',
        \`email\` VARCHAR(150) DEFAULT '',
        \`address\` VARCHAR(255) DEFAULT '',
        \`notes\` TEXT,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX \`idx_supplier_name\` (\`name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [purchCols] = await pool.query('SHOW COLUMNS FROM `purchases`');
    const purchColNames = new Set(purchCols.map((c) => c.Field));
    if (!purchColNames.has('supplier_id')) {
      await pool.query('ALTER TABLE `purchases` ADD COLUMN `supplier_id` INT NULL AFTER `reference`');
    }
    if (!purchColNames.has('paid_amount')) {
      await pool.query('ALTER TABLE `purchases` ADD COLUMN `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER `total_amount`');
      await pool.query('UPDATE `purchases` SET `paid_amount` = `total_amount` WHERE `paid_amount` = 0 AND `total_amount` > 0');
    }
    if (!purchColNames.has('payment_status')) {
      await pool.query("ALTER TABLE `purchases` ADD COLUMN `payment_status` ENUM('paid','partial','unpaid') NOT NULL DEFAULT 'paid' AFTER `paid_amount`");
    }

    // 15. Business Expense Tracking (Ads, Packaging, Salaries, Charges)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`expenses\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`title\` VARCHAR(180) NOT NULL,
        \`category\` VARCHAR(50) NOT NULL DEFAULT 'other',
        \`amount\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        \`expense_date\` DATE NOT NULL,
        \`notes\` TEXT,
        \`created_by\` VARCHAR(120) DEFAULT '',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX \`idx_expense_date\` (\`expense_date\`),
        INDEX \`idx_expense_cat\` (\`category\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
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
