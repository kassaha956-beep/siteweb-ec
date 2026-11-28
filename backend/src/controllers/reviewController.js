const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { reviewCreateSchema } = require('../validators');
const { logActivity } = require('../services/auditService');

function normalizePhone(phone) {
  return String(phone || '').replace(/\D+/g, '');
}

// Public: Get approved reviews & summary stats for a product
async function getProductReviews(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { productId } = req.params;

    const [reviews] = await pool.query(
      `SELECT id, product_id, reviewer_name, skin_type, rating, comment, is_verified, created_at
       FROM product_reviews
       WHERE product_id = ? AND is_approved = 1
       ORDER BY created_at DESC`,
      [productId]
    );

    const total = reviews.length;
    const avgRating = total > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating), 0) / total).toFixed(1))
      : 0;

    return res.json({
      success: true,
      data: reviews,
      meta: {
        avg_rating: avgRating,
        reviews_count: total,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Public: Submit verified review (must match an existing order_reference + phone containing this product)
async function submitProductReview(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { productId } = req.params;
    const validated = reviewCreateSchema.parse(req.body);

    const [orders] = await pool.query(
      `SELECT o.id, o.order_reference, o.full_name, o.phone, o.status
       FROM orders o
       INNER JOIN order_items oi ON oi.order_id = o.id
       WHERE UPPER(o.order_reference) = ?
         AND oi.product_id = ?
         AND o.status != 'cancelled'
       LIMIT 1`,
      [validated.order_reference.toUpperCase(), productId]
    );

    if (orders.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucune commande active contenant ce produit ne correspond à cette référence.',
      });
    }

    const order = orders[0];
    const inputDigits = normalizePhone(validated.phone);
    const orderDigits = normalizePhone(order.phone);
    if (!inputDigits || inputDigits.slice(-8) !== orderDigits.slice(-8)) {
      return res.status(403).json({
        success: false,
        message: 'Le numéro de téléphone ne correspond pas à cette commande.',
      });
    }

    const [existing] = await pool.query(
      'SELECT id FROM product_reviews WHERE order_id = ? AND product_id = ?',
      [order.id, productId]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Vous avez déjà laissé un avis vérifié pour ce produit avec cette commande.',
      });
    }

    const reviewerName = validated.reviewer_name?.trim() || order.full_name;
    const [result] = await pool.query(
      `INSERT INTO product_reviews
        (product_id, order_id, order_reference, reviewer_name, reviewer_phone, skin_type, rating, comment, is_verified, is_approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`,
      [
        productId,
        order.id,
        order.order_reference,
        reviewerName,
        order.phone,
        validated.skin_type || null,
        validated.rating,
        validated.comment.trim(),
      ]
    );

    const [created] = await pool.query(
      'SELECT id, product_id, reviewer_name, skin_type, rating, comment, is_verified, created_at FROM product_reviews WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Merci ! Votre avis vérifié a été publié.',
      data: created[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: List all reviews
async function getAdminReviews(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const [rows] = await pool.query(
      `SELECT pr.*, p.name AS product_name, p.slug AS product_slug
       FROM product_reviews pr
       LEFT JOIN products p ON pr.product_id = p.id
       ORDER BY pr.created_at DESC
       LIMIT 100`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

// Admin: Toggle review visibility
async function toggleReviewApproval(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const isApproved = req.body.is_approved ? 1 : 0;

    const [result] = await pool.query(
      'UPDATE product_reviews SET is_approved = ? WHERE id = ?',
      [isApproved, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Avis introuvable.' });
    }

    await logActivity({
      actor: req.admin,
      action: isApproved ? 'review_approved' : 'review_hidden',
      entity: 'product_review',
      entityId: Number(id),
      details: `Avis #${id} ${isApproved ? 'approuvé' : 'masqué'}`,
    });

    return res.json({ success: true, message: 'Statut de l’avis mis à jour.' });
  } catch (err) {
    next(err);
  }
}

// Admin: Delete review
async function deleteReview(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const [result] = await pool.query('DELETE FROM product_reviews WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Avis introuvable.' });
    }

    await logActivity({
      actor: req.admin,
      action: 'review_deleted',
      entity: 'product_review',
      entityId: Number(id),
      details: `Avis #${id} supprimé`,
    });

    return res.json({ success: true, message: 'Avis supprimé.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProductReviews,
  submitProductReview,
  getAdminReviews,
  toggleReviewApproval,
  deleteReview,
};
