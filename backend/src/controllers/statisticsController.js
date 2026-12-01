const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');

// Admin: High-level KPI overview + 7-day trend + top wilayas + status funnel + stock alerts + recent activity
async function getOverview(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    // 1. Order and revenue aggregates + today & 7d comparison
    const [orderStats] = await pool.query(`
      SELECT 
        COUNT(id) as total_orders,
        COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0) as total_revenue,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_orders,
        COUNT(CASE WHEN status = 'processing' THEN 1 END) as processing_orders,
        COUNT(CASE WHEN status = 'shipped' THEN 1 END) as shipped_orders,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered_orders,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
        COUNT(CASE WHEN status = 'returned' THEN 1 END) as returned_orders,
        COALESCE(SUM(CASE WHEN status = 'returned' THEN delivery_fee ELSE 0 END), 0) as return_delivery_loss,
        COALESCE(AVG(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE NULL END), 0) as avg_order_value,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() AND status NOT IN ('cancelled', 'returned') THEN 1 END) as today_orders,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() AND status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0) as today_revenue,
        COUNT(CASE WHEN created_at >= (NOW() - INTERVAL 7 DAY) AND status NOT IN ('cancelled', 'returned') THEN 1 END) as last_7d_orders,
        COALESCE(SUM(CASE WHEN created_at >= (NOW() - INTERVAL 7 DAY) AND status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0) as last_7d_revenue,
        COUNT(CASE WHEN created_at >= (NOW() - INTERVAL 14 DAY) AND created_at < (NOW() - INTERVAL 7 DAY) AND status NOT IN ('cancelled', 'returned') THEN 1 END) as prev_7d_orders,
        COALESCE(SUM(CASE WHEN created_at >= (NOW() - INTERVAL 14 DAY) AND created_at < (NOW() - INTERVAL 7 DAY) AND status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0) as prev_7d_revenue,
        COUNT(CASE WHEN delivery_type = 'home' AND status NOT IN ('cancelled', 'returned') THEN 1 END) as home_orders,
        COUNT(CASE WHEN delivery_type = 'stop_desk' AND status NOT IN ('cancelled', 'returned') THEN 1 END) as stop_desk_orders,
        COUNT(CASE WHEN coupon_id IS NOT NULL AND status NOT IN ('cancelled', 'returned') THEN 1 END) as coupon_orders,
        COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN discount_amount ELSE 0 END), 0) as total_discounts_given
      FROM orders
    `);

    // 2. Products and Stock stats
    const [productStats] = await pool.query(`
      SELECT 
        COUNT(id) as total_products,
        COALESCE(SUM(CASE WHEN is_pack = 1 THEN 1 ELSE 0 END), 0) as total_packs,
        COALESCE(SUM(CASE WHEN stock_quantity <= 10 AND stock_quantity > 0 THEN 1 ELSE 0 END), 0) as low_stock_products,
        COALESCE(SUM(CASE WHEN stock_quantity <= 0 THEN 1 ELSE 0 END), 0) as out_of_stock_products,
        COALESCE(SUM(stock_quantity * cost_price), 0) as inventory_cost_valuation,
        COALESCE(SUM(stock_quantity * price), 0) as inventory_retail_valuation
      FROM products
    `);

    // 3. Total unique customers
    const [customerStats] = await pool.query('SELECT COUNT(id) as total_customers FROM customers');

    // 4. Gross Profit calculation from order_items for delivered/active orders (excluding cancelled & returned)
    const [profitStats] = await pool.query(`
      SELECT 
        COALESCE(SUM(oi.total_price - (oi.cost_price * oi.quantity)), 0) as total_gross_profit
      FROM order_items oi
      INNER JOIN orders o ON oi.order_id = o.id
      WHERE o.status NOT IN ('cancelled', 'returned')
    `);

    // 5. 7-day daily sales trend for dashboard chart
    const [dailyTrend] = await pool.query(`
      SELECT 
        DATE_FORMAT(created_at, '%Y-%m-%d') as date_label,
        COUNT(CASE WHEN status != 'cancelled' THEN 1 END) as orders_count,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) as revenue
      FROM orders
      WHERE created_at >= (CURDATE() - INTERVAL 6 DAY)
      GROUP BY date_label
      ORDER BY date_label ASC
    `);

    // 6. Top 5 Wilayas by revenue
    const [topWilayas] = await pool.query(`
      SELECT 
        w.id,
        w.code,
        w.name,
        COUNT(o.id) as orders_count,
        COALESCE(SUM(o.total_amount), 0) as total_revenue
      FROM orders o
      INNER JOIN wilayas w ON o.wilaya_id = w.id
      WHERE o.status != 'cancelled'
      GROUP BY w.id, w.code, w.name
      ORDER BY total_revenue DESC, orders_count DESC
      LIMIT 5
    `);

    // 7. Low-stock watchlist (top 5 critical products)
    const [stockAlerts] = await pool.query(`
      SELECT id, name, sku, stock_quantity, price
      FROM products
      WHERE is_active = 1 AND stock_quantity <= 10
      ORDER BY stock_quantity ASC, id ASC
      LIMIT 5
    `);

    // 8. Recent activity feed (safe fallback if table not yet populated)
    let recentActivity = [];
    try {
      const [actRows] = await pool.query(`
        SELECT id, actor_name, action, entity, details, created_at
        FROM activity_logs
        ORDER BY created_at DESC, id DESC
        LIMIT 6
      `);
      recentActivity = actRows;
    } catch {
      recentActivity = [];
    }

    // 9. Recent 6 orders
    const [recentOrders] = await pool.query(`
      SELECT 
        o.id,
        o.order_reference,
        o.full_name,
        o.phone,
        o.commune,
        o.order_notes,
        o.total_amount,
        o.status,
        o.created_at,
        w.code as wilaya_code,
        w.name as wilaya_name
      FROM orders o
      LEFT JOIN wilayas w ON o.wilaya_id = w.id
      ORDER BY o.created_at DESC
      LIMIT 6
    `);

    // 4b. Expenses breakdown (Ads + Other Charges)
    const [expenseStats] = await pool.query(`
      SELECT
        COALESCE(SUM(amount), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN category IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS ads_expenses,
        COALESCE(SUM(CASE WHEN category NOT IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS other_charges
      FROM expenses
    `);

    const totalGross = parseFloat(profitStats[0].total_gross_profit || 0);
    const returnLoss = parseFloat(orderStats[0].return_delivery_loss || 0);
    const totalExpenses = parseFloat(expenseStats[0].total_expenses || 0);
    const adsExpenses = parseFloat(expenseStats[0].ads_expenses || 0);
    const otherCharges = parseFloat(expenseStats[0].other_charges || 0);
    const netProfitAfterReturns = totalGross - returnLoss - totalExpenses;

    return res.json({
      success: true,
      stats: {
        ...orderStats[0],
        ...productStats[0],
        total_customers: customerStats[0].total_customers,
        total_gross_profit: profitStats[0].total_gross_profit,
        total_expenses: totalExpenses,
        ads_expenses: adsExpenses,
        other_charges: otherCharges,
        net_profit_after_returns: netProfitAfterReturns,
        net_profit_real: netProfitAfterReturns,
      },
      daily_trend: dailyTrend,
      top_wilayas: topWilayas,
      stock_alerts: stockAlerts,
      recent_activity: recentActivity,
      recent_orders: recentOrders,
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Sales and revenue over time (daily / weekly / monthly + optional date range)
async function getSalesReports(req, res, next) {
  try {
    const { period = 'daily', limit = 30, date_from, date_to } = req.query;
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 365);

    let dateExpr = "DATE_FORMAT(o.created_at, '%Y-%m-%d')";
    if (period === 'monthly') {
      dateExpr = "DATE_FORMAT(o.created_at, '%Y-%m')";
    } else if (period === 'weekly') {
      dateExpr = "DATE_FORMAT(o.created_at, '%x-S%v')";
    }

    const whereClauses = [];
    const params = [];

    if (date_from) {
      whereClauses.push('o.created_at >= ?');
      params.push(date_from);
    }
    if (date_to) {
      whereClauses.push('o.created_at <= ?');
      params.push(`${date_to} 23:59:59`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const query = `
      SELECT 
        ${dateExpr} as date_label,
        COUNT(o.id) as orders_count,
        COUNT(CASE WHEN o.status = 'delivered' THEN 1 END) as delivered_count,
        COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) as cancelled_count,
        COUNT(CASE WHEN o.status = 'returned' THEN 1 END) as returned_count,
        COALESCE(SUM(CASE WHEN o.status = 'returned' THEN o.delivery_fee ELSE 0 END), 0) as return_loss,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled', 'returned') THEN o.total_amount ELSE 0 END), 0) as revenue,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled', 'returned') THEN (
          SELECT COALESCE(SUM(oi.total_price - (oi.cost_price * oi.quantity)), 0)
          FROM order_items oi
          WHERE oi.order_id = o.id
        ) ELSE 0 END), 0) as profit
      FROM orders o
      ${whereSql}
      GROUP BY date_label
      ORDER BY date_label DESC
      LIMIT ?
    `;

    params.push(safeLimit);
    const [rows] = await pool.query(query, params);

    // Peak ordering hours (00..23)
    const [hourlyRows] = await pool.query(
      `SELECT HOUR(o.created_at) as hour_of_day, COUNT(o.id) as orders_count
       FROM orders o
       ${whereSql}
       GROUP BY hour_of_day
       ORDER BY hour_of_day ASC`,
      params.slice(0, -1)
    );

    // Expenses summary for the same date range
    const expWhere = [];
    const expParams = [];
    if (req.query.date_from) {
      expWhere.push('expense_date >= ?');
      expParams.push(req.query.date_from);
    }
    if (req.query.date_to) {
      expWhere.push('expense_date <= ?');
      expParams.push(req.query.date_to);
    }
    const expWhereSql = expWhere.length > 0 ? `WHERE ${expWhere.join(' AND ')}` : '';
    const [expRows] = await pool.query(
      `SELECT
        COALESCE(SUM(amount), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN category IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS ads_expenses,
        COALESCE(SUM(CASE WHEN category NOT IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS other_charges
       FROM expenses ${expWhereSql}`,
      expParams
    );

    return res.json({
      success: true,
      data: rows.reverse(),
      hourly_distribution: hourlyRows,
      expenses_summary: expRows[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Best selling products, category sales, wilaya sales, top viewed, coupons & top customers
async function getProductReports(req, res, next) {
  try {
    const [bestSellers] = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.sku,
        c.name as category_name,
        COALESCE(SUM(oi.quantity), 0) as total_sold,
        COALESCE(SUM(oi.total_price), 0) as total_revenue,
        COALESCE(SUM(oi.total_price - (oi.cost_price * oi.quantity)), 0) as total_profit,
        (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, id ASC LIMIT 1) as image_url
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      INNER JOIN order_items oi ON p.id = oi.product_id
      INNER JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      GROUP BY p.id
      ORDER BY total_sold DESC
      LIMIT 10
    `);

    const [topViewed] = await pool.query(`
      SELECT 
        p.id,
        p.name,
        p.views_count,
        p.stock_quantity,
        COALESCE((
          SELECT SUM(oi.quantity)
          FROM order_items oi
          INNER JOIN orders o ON o.id = oi.order_id AND o.status != 'cancelled'
          WHERE oi.product_id = p.id
        ), 0) as units_sold
      FROM products p
      WHERE p.is_active = 1
      ORDER BY p.views_count DESC
      LIMIT 6
    `);

    const [categorySales] = await pool.query(`
      SELECT 
        c.id,
        c.name,
        COUNT(DISTINCT o.id) as orders_count,
        COALESCE(SUM(oi.total_price), 0) as total_revenue
      FROM categories c
      INNER JOIN products p ON c.id = p.category_id
      INNER JOIN order_items oi ON p.id = oi.product_id
      INNER JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      GROUP BY c.id
      ORDER BY total_revenue DESC
    `);

    const [wilayaSales] = await pool.query(`
      SELECT 
        w.id,
        w.code,
        w.name,
        COUNT(o.id) as orders_count,
        COALESCE(SUM(o.total_amount), 0) as total_revenue
      FROM orders o
      INNER JOIN wilayas w ON o.wilaya_id = w.id
      WHERE o.status != 'cancelled'
      GROUP BY w.id, w.code, w.name
      ORDER BY total_revenue DESC, orders_count DESC
      LIMIT 10
    `);

    const [topCustomers] = await pool.query(`
      SELECT 
        o.full_name,
        o.phone,
        COUNT(o.id) as orders_count,
        COALESCE(SUM(o.total_amount), 0) as total_spent
      FROM orders o
      WHERE o.status != 'cancelled'
      GROUP BY o.phone, o.full_name
      ORDER BY total_spent DESC, orders_count DESC
      LIMIT 5
    `);

    const [couponStats] = await pool.query(`
      SELECT 
        COUNT(CASE WHEN coupon_id IS NOT NULL THEN 1 END) as coupon_orders,
        COALESCE(SUM(discount_amount), 0) as total_discounts_given
      FROM orders
      WHERE status != 'cancelled'
    `);

    return res.json({
      success: true,
      best_sellers: bestSellers,
      top_viewed: topViewed,
      category_sales: categorySales,
      wilaya_sales: wilayaSales,
      top_customers: topCustomers,
      coupon_stats: couponStats[0] || { coupon_orders: 0, total_discounts_given: 0 },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getSalesReports,
  getProductReports,
};
