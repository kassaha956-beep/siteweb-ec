const { z } = require('zod');
const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { logActivity } = require('../services/auditService');

const seoSettingsSchema = z.object({
  site_title: z.string().trim().min(3, 'Titre SEO requis').max(255),
  site_description: z.string().trim().min(10, 'Description SEO requise').max(500),
  site_keywords: z.string().trim().max(500).optional().default(''),
  og_image: z.string().trim().max(500).optional().default(''),
  google_analytics_id: z.string().trim().max(60).optional().default(''),
  facebook_pixel_id: z.string().trim().max(60).optional().default(''),
  robots_index: z.coerce.boolean().default(true),
});

async function getSeoSettings(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const [rows] = await pool.query('SELECT * FROM seo_settings WHERE id = 1 LIMIT 1');
    return res.json({ success: true, data: rows[0] || {} });
  } catch (err) {
    next(err);
  }
}

async function updateSeoSettings(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = seoSettingsSchema.parse(req.body);

    await pool.query(
      `UPDATE seo_settings
       SET site_title = ?, site_description = ?, site_keywords = ?, og_image = ?,
           google_analytics_id = ?, facebook_pixel_id = ?, robots_index = ?
       WHERE id = 1`,
      [
        validated.site_title,
        validated.site_description,
        validated.site_keywords,
        validated.og_image,
        validated.google_analytics_id,
        validated.facebook_pixel_id,
        validated.robots_index ? 1 : 0,
      ]
    );

    await logActivity({
      actor: req.admin,
      action: 'seo_updated',
      entity: 'seo',
      entityId: 1,
      details: 'Paramètres SEO globaux mis à jour',
    });

    const [rows] = await pool.query('SELECT * FROM seo_settings WHERE id = 1 LIMIT 1');
    return res.json({
      success: true,
      message: 'Paramètres SEO enregistrés avec succès.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function getSeoAudit(req, res, next) {
  try {
    await ensureAllFeaturesSchema();

    const [products] = await pool.query(`
      SELECT p.id, p.name, p.slug, p.short_description, p.description, p.meta_title, p.meta_description,
             (SELECT COUNT(*) FROM product_images pi WHERE pi.product_id = p.id) AS images_count
      FROM products p
      WHERE p.is_active = 1
      ORDER BY p.id DESC
    `);

    const issues = [];
    let passedChecks = 0;
    const totalChecks = products.length * 3;

    for (const p of products) {
      const hasDesc = Boolean((p.meta_description || p.short_description || p.description || '').trim().length >= 20);
      const hasImage = Number(p.images_count || 0) > 0;
      const hasMetaTitle = Boolean((p.meta_title || p.name || '').trim().length >= 5);

      if (hasMetaTitle) passedChecks++;
      if (hasDesc) passedChecks++;
      if (hasImage) passedChecks++;

      if (!hasDesc || !hasImage) {
        issues.push({
          id: p.id,
          name: p.name,
          slug: p.slug,
          missing_description: !hasDesc,
          missing_image: !hasImage,
          missing_custom_meta: !(p.meta_title && p.meta_description),
        });
      }
    }

    const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 100;

    return res.json({
      success: true,
      audit: {
        score,
        total_active_products: products.length,
        issues_count: issues.length,
        issues: issues.slice(0, 20),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSeoSettings,
  updateSeoSettings,
  getSeoAudit,
};
