const { pool } = require('./db');

let indexesEnsuredPromise = null;

const INDEX_DEFINITIONS = [
  { table: 'orders', name: 'idx_orders_status_created', columns: 'status, created_at' },
  { table: 'orders', name: 'idx_orders_wilaya_created', columns: 'wilaya_id, created_at' },
  { table: 'orders', name: 'idx_orders_created', columns: 'created_at' },
  { table: 'order_items', name: 'idx_order_items_order_product', columns: 'order_id, product_id' },
  { table: 'order_items', name: 'idx_order_items_product', columns: 'product_id' },
  { table: 'products', name: 'idx_products_active_cat_created', columns: 'is_active, category_id, created_at' },
  { table: 'products', name: 'idx_products_active_country_cat', columns: 'is_active, country_id, category_id, created_at' },
  { table: 'products', name: 'idx_products_active_feat_created', columns: 'is_active, is_featured, created_at' },
  { table: 'products', name: 'idx_products_stock', columns: 'stock_quantity' },
  { table: 'products', name: 'idx_products_views', columns: 'views_count' },
  { table: 'product_images', name: 'idx_product_images_lookup', columns: 'product_id, is_primary, display_order, id' },
  { table: 'product_reviews', name: 'idx_product_reviews_lookup', columns: 'product_id, is_approved, rating' },
  { table: 'product_variants', name: 'idx_product_variants_lookup', columns: 'product_id, is_active' },
  { table: 'inventory_movements', name: 'idx_inv_mov_created', columns: 'created_at' },
  { table: 'inventory_movements', name: 'idx_inv_mov_prod_created', columns: 'product_id, created_at' },
  { table: 'inventory_movements', name: 'idx_inv_mov_type_created', columns: 'movement_type, created_at' },
  { table: 'order_notifications', name: 'idx_notif_recipient_read_id', columns: 'recipient_type, recipient_id, is_read, id' },
  { table: 'order_assignments', name: 'idx_order_assign_worker', columns: 'worker_id, order_id' },
  { table: 'orders', name: 'idx_orders_phone', columns: 'phone' },
  { table: 'orders', name: 'idx_orders_call_status', columns: 'call_status, created_at' },
  { table: 'products', name: 'idx_products_pack_active', columns: 'is_pack, is_active, created_at' },
  { table: 'purchases', name: 'idx_purchases_date_status', columns: 'purchase_date, status' },
  { table: 'purchases', name: 'idx_purchases_supplier', columns: 'supplier_id' },
  { table: 'expenses', name: 'idx_expenses_cat_date', columns: 'category, expense_date' },
];

/**
 * Idempotently creates composite database indexes for big-data pagination and filtering.
 */
async function ensurePerformanceIndexes() {
  if (indexesEnsuredPromise) return indexesEnsuredPromise;

  indexesEnsuredPromise = (async () => {
    const dbName = process.env.DB_NAME || 'ecommerce_db';
    const [existingRows] = await pool.query(
      `SELECT DISTINCT TABLE_NAME, INDEX_NAME
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = ?`,
      [dbName]
    );

    const existingSet = new Set(
      existingRows.map((r) => `${r.TABLE_NAME}:${r.INDEX_NAME}`)
    );

    const [tableRows] = await pool.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ?`,
      [dbName]
    );
    const existingTables = new Set(tableRows.map((t) => t.TABLE_NAME));

    for (const idx of INDEX_DEFINITIONS) {
      if (!existingTables.has(idx.table)) continue;
      if (existingSet.has(`${idx.table}:${idx.name}`)) continue;

      try {
        await pool.query(
          `CREATE INDEX \`${idx.name}\` ON \`${idx.table}\` (${idx.columns})`
        );
      } catch (err) {
        // Ignore duplicate key name race conditions
        if (err.code !== 'ER_DUP_KEYNAME') {
          console.warn(`Index ${idx.name} on ${idx.table} skipped:`, err.message);
        }
      }
    }
  })().catch((err) => {
    indexesEnsuredPromise = null;
    throw err;
  });

  return indexesEnsuredPromise;
}

module.exports = {
  ensurePerformanceIndexes,
};
