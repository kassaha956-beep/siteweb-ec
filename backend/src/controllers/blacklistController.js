const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { normalizeAlgerianPhone } = require('../services/antiFraudService');
const { logActivity } = require('../services/auditService');

const blacklistSchema = z.object({
  phone: z.string().trim().min(8, 'Numéro de téléphone invalide').max(30),
  reason: z.string().trim().max(255).optional().default(''),
});

async function getBlacklist(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { page = 1, limit = 20, search } = req.query;
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const whereClauses = [];
    const params = [];

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereClauses.push('(phone LIKE ? OR reason LIKE ?)');
      params.push(term, term);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(id) AS total FROM phone_blacklist ${whereSql}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT pb.*,
              (SELECT COUNT(*) FROM orders o WHERE o.phone = pb.phone) AS total_orders,
              (SELECT COUNT(*) FROM orders o WHERE o.phone = pb.phone AND o.status IN ('cancelled', 'returned')) AS cancelled_orders
       FROM phone_blacklist pb
       ${whereSql}
       ORDER BY pb.created_at DESC, pb.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.json({
      success: true,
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

async function addToBlacklist(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = blacklistSchema.parse(req.body);
    const normalized = normalizeAlgerianPhone(validated.phone);

    await pool.query(
      `INSERT INTO phone_blacklist (phone, reason, blocked_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE reason = VALUES(reason), blocked_by = VALUES(blocked_by)`,
      [normalized, validated.reason || 'Bloqué par admin', req.admin?.full_name || 'Admin']
    );

    await logActivity({
      actor: req.admin,
      action: 'phone_blacklisted',
      entity: 'blacklist',
      entityId: 0,
      details: `Numéro bloqué : ${normalized}${validated.reason ? ` (${validated.reason})` : ''}`,
    });

    return res.status(201).json({
      success: true,
      message: `Numéro ${normalized} ajouté à la liste noire.`,
    });
  } catch (err) {
    next(err);
  }
}

async function removeFromBlacklist(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT id, phone FROM phone_blacklist WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Entrée introuvable.' });
    }

    await pool.query('DELETE FROM phone_blacklist WHERE id = ?', [id]);
    await logActivity({
      actor: req.admin,
      action: 'phone_unblocked',
      entity: 'blacklist',
      entityId: Number(id),
      details: `Numéro débloqué : ${existing[0].phone}`,
    });

    return res.json({ success: true, message: 'Numéro retiré de la liste noire.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getBlacklist,
  addToBlacklist,
  removeFromBlacklist,
};
