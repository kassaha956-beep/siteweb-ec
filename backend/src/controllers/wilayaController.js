const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { wilayaUpdateSchema } = require('../validators');
const { logActivity } = require('../services/auditService');

// Public: List all active wilayas for customer checkout
async function getWilayas(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const isAdmin = req.query.admin === 'true';
    let query = 'SELECT * FROM wilayas';
    if (!isAdmin) {
      query += ' WHERE is_active = 1';
    }
    query += ' ORDER BY CAST(code AS UNSIGNED) ASC';

    const [rows] = await pool.query(query);
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

// Public: Get single wilaya delivery price
async function getWilayaDelivery(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM wilayas WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Wilaya non trouvée.' });
    }
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// Admin: Update delivery fee and status for a wilaya
async function updateWilaya(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const validated = wilayaUpdateSchema.parse(req.body);

    const [existing] = await pool.query('SELECT id, name, stop_desk_fee FROM wilayas WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Wilaya introuvable.' });
    }

    const nextStopDeskFee =
      validated.stop_desk_fee !== undefined ? validated.stop_desk_fee : existing[0].stop_desk_fee;

    await pool.query(
      `UPDATE wilayas SET 
        delivery_fee = ?, 
        stop_desk_fee = ?,
        estimated_delivery_days = ?, 
        is_active = ? 
       WHERE id = ?`,
      [validated.delivery_fee, nextStopDeskFee, validated.estimated_delivery_days, validated.is_active ? 1 : 0, id]
    );

    await logActivity({
      actor: req.admin,
      action: 'wilaya_updated',
      entity: 'wilaya',
      entityId: Number(id),
      details: `${existing[0].name} — Domicile: ${validated.delivery_fee} DA, Stop-Desk: ${nextStopDeskFee} DA`,
    });

    const [updated] = await pool.query('SELECT * FROM wilayas WHERE id = ?', [id]);
    return res.json({
      success: true,
      message: `Tarifs de livraison pour ${existing[0].name} mis à jour avec succès.`,
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

// Public: Get communes (baladiyas) for a wilaya by wilaya id or code
async function getWilayaCommunes(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [wilayaRows] = await pool.query(
      'SELECT id, code, name FROM wilayas WHERE id = ? OR LPAD(code, 2, "0") = LPAD(?, 2, "0") LIMIT 1',
      [id, id]
    );
    if (wilayaRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Wilaya non trouvée.' });
    }

    const wilayaCode = String(wilayaRows[0].code).padStart(2, '0');
    const [communes] = await pool.query(
      `SELECT id, commune_name, commune_name_ascii, daira_name, daira_name_ascii, wilaya_code
       FROM algeria_cities
       WHERE LPAD(wilaya_code, 2, '0') = ?
       ORDER BY commune_name_ascii ASC`,
      [wilayaCode]
    );

    return res.json({ success: true, data: communes });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getWilayas,
  getWilayaDelivery,
  getWilayaCommunes,
  updateWilaya,
};
