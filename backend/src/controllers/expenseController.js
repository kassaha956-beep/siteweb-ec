const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const expenseSchema = z.object({
  title: z.string().trim().min(2, 'Libellé requis').max(180),
  category: z.enum(['ads_facebook', 'ads_tiktok', 'ads_other', 'packaging', 'salaries', 'rent', 'other']).default('other'),
  amount: z.coerce.number().positive('Le montant doit être supérieur à 0'),
  expense_date: z.string().trim().min(8, 'Date requise'),
  notes: z.string().trim().max(1000).optional().default(''),
});

async function getExpenses(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { page = 1, limit = 20, search, category, date_from, date_to } = req.query;
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const whereClauses = [];
    const params = [];

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereClauses.push('(title LIKE ? OR notes LIKE ?)');
      params.push(term, term);
    }
    if (category) {
      whereClauses.push('category = ?');
      params.push(category);
    }
    if (date_from) {
      whereClauses.push('expense_date >= ?');
      params.push(date_from);
    }
    if (date_to) {
      whereClauses.push('expense_date <= ?');
      params.push(date_to);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [countRows] = await pool.query(`SELECT COUNT(id) AS total FROM expenses ${whereSql}`, params);
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM expenses ${whereSql} ORDER BY expense_date DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const [summaryRows] = await pool.query(
      `SELECT
        COALESCE(SUM(amount), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN category IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS ads_total,
        COALESCE(SUM(CASE WHEN category = 'packaging' THEN amount ELSE 0 END), 0) AS packaging_total,
        COALESCE(SUM(CASE WHEN category = 'salaries' THEN amount ELSE 0 END), 0) AS salaries_total,
        COALESCE(SUM(CASE WHEN category NOT IN ('ads_facebook', 'ads_tiktok', 'ads_other') THEN amount ELSE 0 END), 0) AS other_charges_total
       FROM expenses ${whereSql}`,
      params
    );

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

async function createExpense(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = expenseSchema.parse(req.body);

    const [result] = await pool.query(
      `INSERT INTO expenses (title, category, amount, expense_date, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        validated.title,
        validated.category,
        validated.amount,
        validated.expense_date,
        validated.notes || '',
        req.admin?.full_name || 'Admin',
      ]
    );

    await logActivity({
      actor: req.admin,
      action: 'expense_created',
      entity: 'expense',
      entityId: result.insertId,
      details: `Charge enregistrée : ${validated.title} (${validated.amount} DA)`,
    });

    const [rows] = await pool.query('SELECT * FROM expenses WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteExpense(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT id, title FROM expenses WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Charge introuvable.' });
    }
    await pool.query('DELETE FROM expenses WHERE id = ?', [id]);
    await logActivity({
      actor: req.admin,
      action: 'expense_deleted',
      entity: 'expense',
      entityId: Number(id),
      details: `Charge supprimée : ${existing[0].title}`,
    });
    return res.json({ success: true, message: 'Charge supprimée.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getExpenses,
  createExpense,
  deleteExpense,
};
