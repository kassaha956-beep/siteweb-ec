const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const bannerSchema = z.object({
  tag: z.string().trim().max(120).optional().default(''),
  title: z.string().trim().min(2, 'Le titre de la bannière est requis').max(255),
  subtitle: z.string().trim().max(1000).optional().default(''),
  cta_text: z.string().trim().max(120).optional().default('Découvrir'),
  highlight: z.string().trim().max(255).optional().default(''),
  href: z.string().trim().max(255).optional().default('/shop'),
  image_url: z
    .string()
    .trim()
    .refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), 'URL image invalide'),
  display_order: z.coerce.number().int().min(0).default(0),
  is_active: z.coerce.boolean().default(true),
});

async function getBanners(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const isAdmin = req.query.admin === 'true';
    const [rows] = await pool.query(
      `SELECT * FROM hero_banners ${isAdmin ? '' : 'WHERE is_active = 1'} ORDER BY display_order ASC, id ASC`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createBanner(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = bannerSchema.parse(req.body);
    const [result] = await pool.query(
      `INSERT INTO hero_banners (tag, title, subtitle, cta_text, highlight, href, image_url, display_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        validated.tag,
        validated.title,
        validated.subtitle,
        validated.cta_text,
        validated.highlight,
        validated.href || '/shop',
        validated.image_url,
        validated.display_order,
        validated.is_active ? 1 : 0,
      ]
    );

    await logActivity({
      actor: req.admin,
      action: 'banner_created',
      entity: 'banner',
      entityId: result.insertId,
      details: `Bannière créée : ${validated.title}`,
    });

    const [rows] = await pool.query('SELECT * FROM hero_banners WHERE id = ?', [result.insertId]);
    return res.status(201).json({
      success: true,
      message: 'Bannière créée avec succès.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function updateBanner(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const validated = bannerSchema.parse(req.body);

    const [existing] = await pool.query('SELECT id FROM hero_banners WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Bannière introuvable.' });
    }

    await pool.query(
      `UPDATE hero_banners
       SET tag = ?, title = ?, subtitle = ?, cta_text = ?, highlight = ?, href = ?, image_url = ?, display_order = ?, is_active = ?
       WHERE id = ?`,
      [
        validated.tag,
        validated.title,
        validated.subtitle,
        validated.cta_text,
        validated.highlight,
        validated.href || '/shop',
        validated.image_url,
        validated.display_order,
        validated.is_active ? 1 : 0,
        id,
      ]
    );

    await logActivity({
      actor: req.admin,
      action: 'banner_updated',
      entity: 'banner',
      entityId: Number(id),
      details: `Bannière modifiée : ${validated.title}`,
    });

    const [rows] = await pool.query('SELECT * FROM hero_banners WHERE id = ?', [id]);
    return res.json({
      success: true,
      message: 'Bannière mise à jour avec succès.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function deleteBanner(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT id, title FROM hero_banners WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Bannière introuvable.' });
    }

    await pool.query('DELETE FROM hero_banners WHERE id = ?', [id]);
    await logActivity({
      actor: req.admin,
      action: 'banner_deleted',
      entity: 'banner',
      entityId: Number(id),
      details: `Bannière supprimée : ${existing[0].title}`,
    });

    return res.json({ success: true, message: 'Bannière supprimée.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getBanners,
  createBanner,
  updateBanner,
  deleteBanner,
};
