const { pool, withTransaction } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { productSchema } = require('../validators');
const { getSuggestedProducts, parsePositiveIntList } = require('../services/recommendationService');
const { logActivity } = require('../services/auditService');

async function syncProductVariants(conn, productId, variants, baseSku) {
  if (!Array.isArray(variants)) return null;

  await conn.query('DELETE FROM product_variants WHERE product_id = ?', [productId]);
  let totalVariantStock = 0;

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const isActive = v.is_active !== false ? 1 : 0;
    const vStock = parseInt(v.stock_quantity || 0, 10);
    if (isActive) {
      totalVariantStock += vStock;
    }
    const vSku = v.sku && v.sku.trim() ? v.sku.trim() : `${baseSku || `BYD-${productId}`}-V${i + 1}`;
    await conn.query(
      `INSERT INTO product_variants
        (product_id, label, sku, price, discount_price, stock_quantity, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        v.label.trim(),
        vSku,
        v.price,
        v.discount_price || null,
        vStock,
        isActive,
      ]
    );
  }

  return variants.length > 0 ? totalVariantStock : null;
}

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

// Public / Admin: Get products with filters & pagination
async function getProducts(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const {
      page = 1,
      limit = 12,
      category,
      search,
      min_price,
      max_price,
      sort = 'newest',
      featured,
      in_stock,
      admin = 'false',
    } = req.query;

    const isAdmin = admin === 'true';
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const params = [];
    const countParams = [];

    let whereClauses = [];

    if (!isAdmin) {
      whereClauses.push('p.is_active = 1');
    }

    if (category) {
      const [allCats] = await pool.query('SELECT id, parent_id, slug FROM categories');
      const isNum = /^\d+$/.test(category);
      const rootCat = isNum
        ? allCats.find((c) => c.id === parseInt(category, 10))
        : allCats.find((c) => c.slug === category);

      if (!rootCat) {
        whereClauses.push('1 = 0');
      } else {
        const descendantIds = [rootCat.id];
        const queue = [rootCat.id];
        while (queue.length > 0) {
          const curr = queue.shift();
          for (const c of allCats) {
            if (c.parent_id === curr && !descendantIds.includes(c.id)) {
              descendantIds.push(c.id);
              queue.push(c.id);
            }
          }
        }
        const placeholders = descendantIds.map(() => '?').join(',');
        whereClauses.push(`p.category_id IN (${placeholders})`);
        params.push(...descendantIds);
        countParams.push(...descendantIds);
      }
    }

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereClauses.push('(p.name LIKE ? OR p.short_description LIKE ? OR p.description LIKE ? OR p.sku LIKE ?)');
      params.push(term, term, term, term);
      countParams.push(term, term, term, term);
    }

    if (min_price) {
      whereClauses.push('COALESCE(p.discount_price, p.price) >= ?');
      params.push(parseFloat(min_price));
      countParams.push(parseFloat(min_price));
    }

    if (max_price) {
      whereClauses.push('COALESCE(p.discount_price, p.price) <= ?');
      params.push(parseFloat(max_price));
      countParams.push(parseFloat(max_price));
    }

    if (featured === 'true' || featured === '1') {
      whereClauses.push('p.is_featured = 1');
    }

    if (in_stock === 'true') {
      whereClauses.push('p.stock_quantity > 0');
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Sorting
    let orderSql = 'ORDER BY p.created_at DESC';
    if (sort === 'price_asc') {
      orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) ASC';
    } else if (sort === 'price_desc') {
      orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) DESC';
    } else if (sort === 'popularity') {
      orderSql = 'ORDER BY p.views_count DESC, p.id DESC';
    } else if (sort === 'name_asc') {
      orderSql = 'ORDER BY p.name ASC';
    }

    // Count query
    const countQuery = `
      SELECT COUNT(p.id) as total
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN categories pcat ON c.parent_id = pcat.id
      ${whereSql}
    `;
    const [countResult] = await pool.query(countQuery, countParams);
    const total = countResult[0].total;

    // Main query
    const query = `
      SELECT 
        p.*,
        c.name as category_name,
        c.slug as category_slug,
        pcat.name as parent_category_name,
        pcat.slug as parent_category_slug,
        (
          SELECT image_url 
          FROM product_images 
          WHERE product_id = p.id 
          ORDER BY is_primary DESC, display_order ASC, id ASC 
          LIMIT 1
        ) as primary_image,
        (
          SELECT ROUND(AVG(rating), 1)
          FROM product_reviews
          WHERE product_id = p.id AND is_approved = 1
        ) as avg_rating,
        (
          SELECT COUNT(*)
          FROM product_reviews
          WHERE product_id = p.id AND is_approved = 1
        ) as reviews_count,
        (
          SELECT COUNT(*)
          FROM product_variants
          WHERE product_id = p.id AND is_active = 1
        ) as variants_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN categories pcat ON c.parent_id = pcat.id
      ${whereSql}
      ${orderSql}
      LIMIT ? OFFSET ?
    `;

    params.push(parseInt(limit, 10), parseInt(offset, 10));
    const [products] = await pool.query(query, params);

    return res.json({
      success: true,
      data: products,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / parseInt(limit, 10)) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Public: Get featured products
async function getFeaturedProducts(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const limit = parseInt(req.query.limit || '8', 10);
    const query = `
      SELECT 
        p.*,
        c.name as category_name,
        c.slug as category_slug,
        (
          SELECT image_url 
          FROM product_images 
          WHERE product_id = p.id 
          ORDER BY is_primary DESC, display_order ASC, id ASC 
          LIMIT 1
        ) as primary_image,
        (
          SELECT ROUND(AVG(rating), 1)
          FROM product_reviews
          WHERE product_id = p.id AND is_approved = 1
        ) as avg_rating,
        (
          SELECT COUNT(*)
          FROM product_reviews
          WHERE product_id = p.id AND is_approved = 1
        ) as reviews_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.is_featured = 1
      ORDER BY p.views_count DESC, p.created_at DESC
      LIMIT ?
    `;
    const [products] = await pool.query(query, [limit]);
    return res.json({ success: true, data: products });
  } catch (err) {
    next(err);
  }
}

// Public: Get product by slug or id + increment views
async function getProduct(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { idOrSlug } = req.params;
    const isNum = /^\d+$/.test(idOrSlug);

    const [products] = await pool.query(
      `
      SELECT 
        p.*,
        c.name as category_name,
        c.slug as category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${isNum ? 'p.id' : 'p.slug'} = ?
    `,
      [idOrSlug]
    );

    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Produit introuvable.' });
    }

    const product = products[0];

    // Increment views silently
    pool.query('UPDATE products SET views_count = views_count + 1 WHERE id = ?', [product.id]).catch(() => {});

    // Fetch images
    const [images] = await pool.query(
      'SELECT id, image_url, is_primary, display_order FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, display_order ASC, id ASC',
      [product.id]
    );
    product.images = images;

    // Fetch variants
    const includeInactiveVariants = req.query.admin === 'true';
    const [variants] = await pool.query(
      `SELECT id, label, sku, price, discount_price, stock_quantity, is_active
       FROM product_variants
       WHERE product_id = ? ${includeInactiveVariants ? '' : 'AND is_active = 1'}
       ORDER BY price ASC, id ASC`,
      [product.id]
    );
    product.variants = variants;

    // Fetch review summary
    const [reviewStats] = await pool.query(
      `SELECT ROUND(AVG(rating), 1) as avg_rating, COUNT(*) as reviews_count
       FROM product_reviews
       WHERE product_id = ? AND is_approved = 1`,
      [product.id]
    );
    product.avg_rating = reviewStats[0]?.avg_rating || 0;
    product.reviews_count = reviewStats[0]?.reviews_count || 0;

    // Fetch intelligent purchase-based & similarity suggestions
    product.related_products = await getSuggestedProducts({
      productIds: [product.id],
      limit: 4,
    });

    return res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
}

// Public: Get product suggestions based on co-purchased & related products
async function getProductSuggestions(req, res, next) {
  try {
    const { productId, productIds, excludeIds, limit = 4 } = req.query;
    const anchorIds = parsePositiveIntList([
      ...parsePositiveIntList(productId),
      ...parsePositiveIntList(productIds),
    ]);
    const excluded = parsePositiveIntList(excludeIds);

    const suggestions = await getSuggestedProducts({
      productIds: anchorIds,
      excludeIds: excluded,
      limit: parseInt(limit, 10) || 4,
    });

    return res.json({
      success: true,
      data: suggestions,
      meta: {
        anchor_product_ids: anchorIds,
        count: suggestions.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Create product
async function createProduct(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const validated = productSchema.parse(req.body);
    const hasVariants = Array.isArray(validated.variants) && validated.variants.length > 0;
    const effectiveStock = hasVariants
      ? validated.variants.reduce((sum, v) => sum + (v.is_active === false ? 0 : parseInt(v.stock_quantity || 0, 10)), 0)
      : validated.stock_quantity || 0;

    let baseSlug = slugify(validated.name);
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const [existing] = await pool.query('SELECT id FROM products WHERE slug = ?', [slug]);
      if (existing.length === 0) break;
      slug = `${baseSlug}-${counter++}`;
    }

    const sku = validated.sku || `BYD-${Date.now().toString().slice(-6)}`;

    const result = await withTransaction(async (conn) => {
      // 1. Insert product
      const [pRes] = await conn.query(
        `INSERT INTO products 
         (category_id, name, slug, description, short_description, price, discount_price, cost_price, stock_quantity, sku, is_active, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          validated.category_id,
          validated.name,
          slug,
          validated.description || '',
          validated.short_description || '',
          validated.price,
          validated.discount_price || null,
          validated.cost_price || 0,
          effectiveStock,
          sku,
          validated.is_active ? 1 : 0,
          validated.is_featured ? 1 : 0,
        ]
      );

      const productId = pRes.insertId;

      // 2. Insert images
      if (req.body.images && Array.isArray(req.body.images) && req.body.images.length > 0) {
        for (let i = 0; i < req.body.images.length; i++) {
          const imgUrl = req.body.images[i];
          if (imgUrl && typeof imgUrl === 'string') {
            await conn.query(
              'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES (?, ?, ?, ?)',
              [productId, imgUrl, i === 0 ? 1 : 0, i]
            );
          }
        }
      }

      // 2b. Insert variants if provided
      if (hasVariants) {
        await syncProductVariants(conn, productId, validated.variants, sku);
      }

      // 3. Record initial stock in inventory_movements
      if (effectiveStock > 0) {
        await conn.query(
          `INSERT INTO inventory_movements (product_id, admin_id, movement_type, quantity, previous_stock, new_stock, reason)
           VALUES (?, ?, 'in', ?, 0, ?, 'Stock initial lors de la création du produit')`,
          [productId, req.admin ? req.admin.id : null, effectiveStock, effectiveStock]
        );
      }

      return productId;
    });

    await logActivity({
      actor: req.admin,
      action: 'product_created',
      entity: 'product',
      entityId: result,
      details: `Produit créé : ${validated.name}`,
    });

    const [created] = await pool.query('SELECT * FROM products WHERE id = ?', [result]);
    return res.status(201).json({
      success: true,
      message: 'Produit créé avec succès.',
      data: created[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Update product
async function updateProduct(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const { id } = req.params;
    const validated = productSchema.parse(req.body);

    const [existing] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Produit introuvable.' });
    }

    const currentProduct = existing[0];

    let slug = currentProduct.slug;
    if (currentProduct.name !== validated.name) {
      let baseSlug = slugify(validated.name);
      slug = baseSlug;
      let counter = 1;
      while (true) {
        const [conflict] = await pool.query('SELECT id FROM products WHERE slug = ? AND id != ?', [slug, id]);
        if (conflict.length === 0) break;
        slug = `${baseSlug}-${counter++}`;
      }
    }

    await withTransaction(async (conn) => {
      const hasVariantsInput = Array.isArray(validated.variants);
      let newStock = validated.stock_quantity;
      if (hasVariantsInput) {
        const syncedStock = await syncProductVariants(
          conn,
          id,
          validated.variants,
          validated.sku || currentProduct.sku
        );
        if (syncedStock !== null) {
          newStock = syncedStock;
        }
      }

      // Check if stock changed directly
      const oldStock = currentProduct.stock_quantity;
      if (oldStock !== newStock) {
        const diff = newStock - oldStock;
        await conn.query(
          `INSERT INTO inventory_movements (product_id, admin_id, movement_type, quantity, previous_stock, new_stock, reason)
           VALUES (?, ?, ?, ?, ?, ?, 'Mise à jour manuelle du stock')`,
          [
            id,
            req.admin ? req.admin.id : null,
            diff > 0 ? 'in' : 'out',
            Math.abs(diff),
            oldStock,
            newStock,
          ]
        );
      }

      // Update product table
      await conn.query(
        `UPDATE products SET 
          category_id = ?, 
          name = ?, 
          slug = ?, 
          description = ?, 
          short_description = ?, 
          price = ?, 
          discount_price = ?, 
          cost_price = ?, 
          stock_quantity = ?, 
          sku = ?, 
          is_active = ?, 
          is_featured = ?
        WHERE id = ?`,
        [
          validated.category_id,
          validated.name,
          slug,
          validated.description || '',
          validated.short_description || '',
          validated.price,
          validated.discount_price || null,
          validated.cost_price || 0,
          newStock,
          validated.sku || currentProduct.sku,
          validated.is_active ? 1 : 0,
          validated.is_featured ? 1 : 0,
          id,
        ]
      );

      // Replace images if provided
      if (req.body.images && Array.isArray(req.body.images)) {
        await conn.query('DELETE FROM product_images WHERE product_id = ?', [id]);
        for (let i = 0; i < req.body.images.length; i++) {
          const imgUrl = req.body.images[i];
          if (imgUrl && typeof imgUrl === 'string') {
            await conn.query(
              'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES (?, ?, ?, ?)',
              [id, imgUrl, i === 0 ? 1 : 0, i]
            );
          }
        }
      }
    });

    await logActivity({
      actor: req.admin,
      action: 'product_updated',
      entity: 'product',
      entityId: Number(id),
      details: `Produit modifié : ${validated.name}`,
    });

    const [updated] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    return res.json({
      success: true,
      message: 'Produit mis à jour avec succès.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Delete product (soft-deactivate if product was already ordered)
async function deleteProduct(req, res, next) {
  try {
    const { id } = req.params;

    const [ordersCount] = await pool.query('SELECT COUNT(*) as count FROM order_items WHERE product_id = ?', [id]);
    if (ordersCount[0].count > 0) {
      // Historical orders exist! Deactivate instead of hard delete to protect history
      await pool.query('UPDATE products SET is_active = 0 WHERE id = ?', [id]);
      await logActivity({
        actor: req.admin,
        action: 'product_deactivated',
        entity: 'product',
        entityId: Number(id),
        details: `Produit #${id} désactivé (commandes existantes)`,
      });
      return res.json({
        success: true,
        message: 'Ce produit figure dans des commandes passées. Il a été désactivé pour préserver l\'intégrité des rapports financiers.',
      });
    }

    await pool.query('DELETE FROM products WHERE id = ?', [id]);
    await logActivity({
      actor: req.admin,
      action: 'product_deleted',
      entity: 'product',
      entityId: Number(id),
      details: `Produit #${id} supprimé`,
    });
    return res.json({ success: true, message: 'Produit supprimé définitivement avec succès.' });
  } catch (err) {
    next(err);
  }
}

// Image upload helper
async function uploadImage(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Aucun fichier image reçu.' });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    return res.json({
      success: true,
      imageUrl,
      fullUrl: `${req.protocol}://${req.get('host')}${imageUrl}`,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProducts,
  getFeaturedProducts,
  getProduct,
  getProductSuggestions,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadImage,
};
