const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Nom du fournisseur requis').max(150),
  phone: z.string().trim().max(40).optional().default(''),
  email: z.string().trim().max(150).optional().default(''),
  address: z.string().trim().max(255).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

async function getSuppliers(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { search } = req.query;
    const whereClauses = [];
    const params = [];

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereClauses.push('(s.name LIKE ? OR s.phone LIKE ? OR s.email LIKE ?)');
      params.push(term, term, term);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT s.*,
              COUNT(p.id) AS purchases_count,
              COALESCE(SUM(CASE WHEN p.status != 'cancelled' THEN p.total_amount ELSE 0 END), 0) AS total_purchased,
              COALESCE(SUM(CASE WHEN p.status != 'cancelled' THEN p.paid_amount ELSE 0 END), 0) AS total_paid,
              COALESCE(SUM(CASE WHEN p.status != 'cancelled' THEN GREATEST(p.total_amount - p.paid_amount, 0) ELSE 0 END), 0) AS remaining_balance
       FROM suppliers s
       LEFT JOIN purchases p ON p.supplier_id = s.id
       ${whereSql}
       GROUP BY s.id
       ORDER BY remaining_balance DESC, s.name ASC`,
      params
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createSupplier(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = supplierSchema.parse(req.body);

    const [result] = await pool.query(
      'INSERT INTO suppliers (name, phone, email, address, notes) VALUES (?, ?, ?, ?, ?)',
      [validated.name, validated.phone, validated.email, validated.address, validated.notes]
    );

    await logActivity({
      actor: req.admin,
      action: 'supplier_created',
      entity: 'supplier',
      entityId: result.insertId,
      details: `Fournisseur ajouté : ${validated.name}`,
    });

    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateSupplier(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const validated = supplierSchema.parse(req.body);

    const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Fournisseur introuvable.' });
    }

    await pool.query(
      'UPDATE suppliers SET name = ?, phone = ?, email = ?, address = ?, notes = ? WHERE id = ?',
      [validated.name, validated.phone, validated.email, validated.address, validated.notes, id]
    );

    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [id]);
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteSupplier(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    await pool.query('UPDATE purchases SET supplier_id = NULL WHERE supplier_id = ?', [id]);
    await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Fournisseur supprimé.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
