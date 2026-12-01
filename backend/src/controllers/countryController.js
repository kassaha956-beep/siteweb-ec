const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const countrySchema = z.object({
  name: z.string().trim().min(2, 'Le nom du pays est obligatoire').max(120),
  code: z.string().trim().max(10).optional().default(''),
  flag: z.string().trim().max(16).optional().default(''),
  is_active: z.coerce.boolean().default(true),
});

async function getCountries(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const isAdmin = req.query.admin === 'true';
    const [rows] = await pool.query(
      `SELECT c.*,
              (SELECT COUNT(*) FROM products p WHERE p.country_id = c.id) AS products_count
       FROM countries c
       ${isAdmin ? '' : 'WHERE c.is_active = 1'}
       ORDER BY c.name ASC`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createCountry(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = countrySchema.parse(req.body);
    const [result] = await pool.query(
      'INSERT INTO countries (name, code, flag, is_active) VALUES (?, ?, ?, ?)',
      [validated.name, validated.code.toUpperCase(), validated.flag, validated.is_active ? 1 : 0]
    );

    await logActivity({
      actor: req.admin,
      action: 'country_created',
      entity: 'country',
      entityId: result.insertId,
      details: `Pays ajouté : ${validated.name}`,
    });

    const [rows] = await pool.query('SELECT * FROM countries WHERE id = ?', [result.insertId]);
    return res.status(201).json({
      success: true,
      message: 'Pays ajouté avec succès.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function updateCountry(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const validated = countrySchema.parse(req.body);

    const [existing] = await pool.query('SELECT id FROM countries WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Pays introuvable.' });
    }

    await pool.query(
      'UPDATE countries SET name = ?, code = ?, flag = ?, is_active = ? WHERE id = ?',
      [validated.name, validated.code.toUpperCase(), validated.flag, validated.is_active ? 1 : 0, id]
    );

    await logActivity({
      actor: req.admin,
      action: 'country_updated',
      entity: 'country',
      entityId: Number(id),
      details: `Pays modifié : ${validated.name}`,
    });

    const [rows] = await pool.query('SELECT * FROM countries WHERE id = ?', [id]);
    return res.json({
      success: true,
      message: 'Pays mis à jour avec succès.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function deleteCountry(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT id, name FROM countries WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Pays introuvable.' });
    }

    await pool.query('UPDATE products SET country_id = NULL WHERE country_id = ?', [id]);
    await pool.query('DELETE FROM countries WHERE id = ?', [id]);

    await logActivity({
      actor: req.admin,
      action: 'country_deleted',
      entity: 'country',
      entityId: Number(id),
      details: `Pays supprimé : ${existing[0].name}`,
    });

    return res.json({ success: true, message: 'Pays supprimé avec succès.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCountries,
  createCountry,
  updateCountry,
  deleteCountry,
};
