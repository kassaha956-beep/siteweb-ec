const crypto = require('crypto');
const { z } = require('zod');
const { pool, withTransaction } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const purchaseSchema = z.object({
  supplier_id: z.coerce.number().int().positive().nullable().optional(),
  supplier_name: z.string().trim().min(2, 'Nom du fournisseur requis').max(150),
  supplier_phone: z.string().trim().max(40).optional().default(''),
  purchase_date: z.string().trim().min(8, 'Date d’achat requise'),
  status: z.enum(['received', 'pending', 'cancelled']).default('received'),
  paid_amount: z.coerce.number().min(0).optional(),
  notes: z.string().trim().max(1000).optional().default(''),
  apply_to_stock: z.coerce.boolean().default(true),
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive('Produit invalide'),
        quantity: z.coerce.number().int().positive('La quantité doit être > 0'),
        unit_cost: z.coerce.number().min(0, 'Le coût unitaire doit être >= 0'),
      })
    )
    .min(1, 'Ajoutez au moins un produit à cet achat'),
});

function computePaymentStatus(totalAmount, paidAmount) {
  const total = Number(totalAmount || 0);
  const paid = Number(paidAmount || 0);
  if (paid >= total || total <= 0) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}

function generatePurchaseRef() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ACH-${dateStr}-${rand}`;
}

async function getPurchases(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const {
      page = 1,
      limit = 20,
      search,
      status,
      payment_status,
      date_from,
      date_to,
      sort = 'newest',
    } = req.query;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const whereClauses = [];
    const params = [];
    const countParams = [];

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereClauses.push('(p.reference LIKE ? OR p.supplier_name LIKE ? OR p.supplier_phone LIKE ? OR p.notes LIKE ?)');
      params.push(term, term, term, term);
      countParams.push(term, term, term, term);
    }

    if (status) {
      whereClauses.push('p.status = ?');
      params.push(status);
      countParams.push(status);
    }

    if (payment_status) {
      whereClauses.push('p.payment_status = ?');
      params.push(payment_status);
      countParams.push(payment_status);
    }

    if (date_from) {
      whereClauses.push('p.purchase_date >= ?');
      params.push(date_from);
      countParams.push(date_from);
    }

    if (date_to) {
      whereClauses.push('p.purchase_date <= ?');
      params.push(date_to);
      countParams.push(date_to);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    let orderSql = 'ORDER BY p.purchase_date DESC, p.id DESC';
    if (sort === 'oldest') {
      orderSql = 'ORDER BY p.purchase_date ASC, p.id ASC';
    } else if (sort === 'amount_desc') {
      orderSql = 'ORDER BY p.total_amount DESC, p.id DESC';
    } else if (sort === 'amount_asc') {
      orderSql = 'ORDER BY p.total_amount ASC, p.id DESC';
    }

    const [countRows] = await pool.query(
      `SELECT COUNT(p.id) AS total FROM purchases p ${whereSql}`,
      countParams
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*,
              GREATEST(p.total_amount - p.paid_amount, 0) AS remaining_balance,
              COUNT(pi.id) AS items_count,
              COALESCE(SUM(pi.quantity), 0) AS total_units
       FROM purchases p
       LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
       ${whereSql}
       GROUP BY p.id
       ${orderSql}
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const [summaryRows] = await pool.query(`
      SELECT
        COUNT(id) AS total_purchases,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_spent,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN paid_amount ELSE 0 END), 0) AS total_paid,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS total_unpaid,
        COUNT(CASE WHEN status = 'received' THEN 1 END) AS received_count,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_count
      FROM purchases
    `);

    return res.json({
      success: true,
      summary: summaryRows[0],
      data: rows,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPurchase(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;

    const [rows] = await pool.query('SELECT * FROM purchases WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Achat introuvable.' });
    }

    const [items] = await pool.query(
      `SELECT pi.*,
              (SELECT image_url FROM product_images WHERE product_id = pi.product_id ORDER BY is_primary DESC, id ASC LIMIT 1) AS image_url
       FROM purchase_items pi
       WHERE pi.purchase_id = ?
       ORDER BY pi.id ASC`,
      [id]
    );

    return res.json({
      success: true,
      data: {
        ...rows[0],
        items,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createPurchase(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = purchaseSchema.parse(req.body);
    const reference = generatePurchaseRef();

    const productIds = validated.items.map((i) => i.product_id);
    const [dbProducts] = await pool.query(
      'SELECT id, name, sku, stock_quantity FROM products WHERE id IN (?)',
      [productIds]
    );
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    for (const item of validated.items) {
      if (!productMap.has(item.product_id)) {
        return res.status(400).json({
          success: false,
          message: `Produit #${item.product_id} introuvable.`,
        });
      }
    }

    const totalAmount = validated.items.reduce(
      (sum, item) => sum + item.quantity * item.unit_cost,
      0
    );
    const paidAmount =
      validated.paid_amount !== undefined
        ? Math.min(Number(validated.paid_amount), totalAmount)
        : totalAmount;
    const paymentStatus = computePaymentStatus(totalAmount, paidAmount);

    const purchaseId = await withTransaction(async (conn) => {
      const [pRes] = await conn.query(
        `INSERT INTO purchases (reference, supplier_id, supplier_name, supplier_phone, purchase_date, status, total_amount, paid_amount, payment_status, notes, admin_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          reference,
          validated.supplier_id || null,
          validated.supplier_name,
          validated.supplier_phone || '',
          validated.purchase_date,
          validated.status,
          totalAmount,
          paidAmount,
          paymentStatus,
          validated.notes || '',
          req.admin?.userType === 'admin' ? req.admin.id : null,
        ]
      );
      const newId = pRes.insertId;

      for (const item of validated.items) {
        const prod = productMap.get(item.product_id);
        const lineTotal = item.quantity * item.unit_cost;

        await conn.query(
          `INSERT INTO purchase_items (purchase_id, product_id, product_name, sku, quantity, unit_cost, total_cost)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [newId, prod.id, prod.name, prod.sku || '', item.quantity, item.unit_cost, lineTotal]
        );

        if (validated.status === 'received' && validated.apply_to_stock) {
          const [curProdRows] = await conn.query(
            'SELECT stock_quantity FROM products WHERE id = ? FOR UPDATE',
            [prod.id]
          );
          const prevStock = Number(curProdRows[0]?.stock_quantity || 0);
          const newStock = prevStock + item.quantity;

          await conn.query(
            'UPDATE products SET stock_quantity = ?, cost_price = ? WHERE id = ?',
            [newStock, item.unit_cost, prod.id]
          );

          await conn.query(
            `INSERT INTO inventory_movements (product_id, admin_id, movement_type, quantity, previous_stock, new_stock, reason)
             VALUES (?, ?, 'in', ?, ?, ?, ?)`,
            [
              prod.id,
              req.admin?.userType === 'admin' ? req.admin.id : null,
              item.quantity,
              prevStock,
              newStock,
              `Achat fournisseur ${reference} (${validated.supplier_name})`,
            ]
          );
        }
      }

      return newId;
    });

    await logActivity({
      actor: req.admin,
      action: 'purchase_created',
      entity: 'purchase',
      entityId: purchaseId,
      details: `Achat ${reference} (${validated.supplier_name}) — ${totalAmount.toLocaleString()} DA`,
    });

    const [created] = await pool.query('SELECT * FROM purchases WHERE id = ?', [purchaseId]);
    return res.status(201).json({
      success: true,
      message: `Achat ${reference} enregistré avec succès.`,
      data: created[0],
    });
  } catch (err) {
    next(err);
  }
}

async function deletePurchase(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id, reference, supplier_name FROM purchases WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Achat introuvable.' });
    }

    await pool.query('DELETE FROM purchases WHERE id = ?', [id]);

    await logActivity({
      actor: req.admin,
      action: 'purchase_deleted',
      entity: 'purchase',
      entityId: Number(id),
      details: `Achat supprimé : ${existing[0].reference} (${existing[0].supplier_name})`,
    });

    return res.json({ success: true, message: 'Achat supprimé avec succès.' });
  } catch (err) {
    next(err);
  }
}

async function updatePurchasePayment(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const { add_payment, paid_amount } = req.body;

    const [rows] = await pool.query('SELECT id, reference, total_amount, paid_amount FROM purchases WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Achat introuvable.' });
    }
    const purchase = rows[0];
    const total = Number(purchase.total_amount || 0);
    let nextPaid = Number(purchase.paid_amount || 0);

    if (add_payment !== undefined) {
      nextPaid = Math.min(total, Math.max(0, nextPaid + Number(add_payment || 0)));
    } else if (paid_amount !== undefined) {
      nextPaid = Math.min(total, Math.max(0, Number(paid_amount || 0)));
    }

    const paymentStatus = computePaymentStatus(total, nextPaid);
    await pool.query('UPDATE purchases SET paid_amount = ?, payment_status = ? WHERE id = ?', [
      nextPaid,
      paymentStatus,
      id,
    ]);

    await logActivity({
      actor: req.admin,
      action: 'purchase_payment_updated',
      entity: 'purchase',
      entityId: Number(id),
      details: `Paiement fournisseur mis à jour (${purchase.reference}) : ${nextPaid.toLocaleString()} / ${total.toLocaleString()} DA`,
    });

    return res.json({
      success: true,
      data: {
        id: Number(id),
        paid_amount: nextPaid,
        remaining_balance: Math.max(0, total - nextPaid),
        payment_status: paymentStatus,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPurchases,
  getPurchase,
  createPurchase,
  updatePurchasePayment,
  deletePurchase,
};
