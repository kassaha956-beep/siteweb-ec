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

async function syncProductPackItems(conn, packProductId, isPack, packItems) {
  await conn.query('DELETE FROM product_pack_items WHERE pack_product_id = ?', [packProductId]);
  if (!isPack || !Array.isArray(packItems) || packItems.length === 0) return;

  const seen = new Set();
  let order = 0;
  for (const item of packItems) {
    const itemId = parseInt(item.product_id, 10);
    const qty = Math.max(parseInt(item.quantity || 1, 10), 1);
    if (!itemId || itemId === Number(packProductId) || seen.has(itemId)) continue;
    seen.add(itemId);
    await conn.query(
      'INSERT INTO product_pack_items (pack_product_id, item_product_id, quantity, display_order) VALUES (?, ?, ?, ?)',
      [packProductId, itemId, qty, order++]
    );
  }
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
      status,
      stock_status,
      is_pack,
      country,
      admin = 'false',
    } = req.query;

    const isAdmin = admin === 'true';
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 100);
    const offset = (pageNum - 1) * limitNum;
    const params = [];
    const countParams = [];

    let whereClauses = [];

    if (!isAdmin) {
      whereClauses.push('p.is_active = 1');
    } else if (status === 'active') {
      whereClauses.push('p.is_active = 1');
    } else if (status === 'inactive') {
      whereClauses.push('p.is_active = 0');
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

    if (is_pack === 'true' || is_pack === '1') {
      whereClauses.push('p.is_pack = 1');
    } else if (is_pack === 'false' || is_pack === '0') {
      whereClauses.push('p.is_pack = 0');
    }

    if (country) {
      whereClauses.push('p.country_id = ?');
      params.push(parseInt(country, 10));
      countParams.push(parseInt(country, 10));
    }

    if (stock_status === 'in_stock') {
      whereClauses.push('p.stock_quantity > 10');
    } else if (stock_status === 'low') {
      whereClauses.push('p.stock_quantity > 0 AND p.stock_quantity <= 10');
    } else if (stock_status === 'out') {
      whereClauses.push('p.stock_quantity <= 0');
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Sorting
    let orderSql = 'ORDER BY p.created_at DESC';
    if (sort === 'grouped') {
      orderSql = "ORDER BY COALESCE(co.name, 'zzzz') ASC, COALESCE(c.name, 'zzzz') ASC, p.is_pack ASC, p.created_at DESC";
    } else if (sort === 'price_asc') {
      orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) ASC';
    } else if (sort === 'price_desc') {
      orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) DESC';
    } else if (sort === 'popularity') {
      orderSql = 'ORDER BY p.views_count DESC, p.id DESC';
    } else if (sort === 'name_asc') {
      orderSql = 'ORDER BY p.name ASC';
    } else if (sort === 'stock_asc') {
      orderSql = 'ORDER BY p.stock_quantity ASC, p.id DESC';
    }

    // Fast count query without unnecessary joins
    const countQuery = `
      SELECT COUNT(p.id) as total
      FROM products p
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
        co.name as country_name,
        co.flag as country_flag,
        co.code as country_code,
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
        ) as variants_count,
        (
          SELECT COUNT(*)
          FROM product_pack_items
          WHERE pack_product_id = p.id
        ) as pack_items_count,
        (
          SELECT GROUP_CONCAT(ip.name ORDER BY ppi.display_order ASC, ppi.id ASC SEPARATOR ' • ')
          FROM product_pack_items ppi
          INNER JOIN products ip ON ip.id = ppi.item_product_id
          WHERE ppi.pack_product_id = p.id
        ) as pack_items_summary
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN categories pcat ON c.parent_id = pcat.id
      LEFT JOIN countries co ON p.country_id = co.id
      ${whereSql}
      ${orderSql}
      LIMIT ? OFFSET ?
    `;

    params.push(limitNum, offset);
    const [products] = await pool.query(query, params);

    return res.json({
      success: true,
      data: products,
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
      WHERE p.is_active = 1 AND p.is_featured = 1 AND p.is_pack = 0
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
        c.slug as category_slug,
        co.name as country_name,
        co.flag as country_flag,
        co.code as country_code
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN countries co ON p.country_id = co.id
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

    // Fetch pack items if this product is a pack
    if (product.is_pack) {
      const [packItems] = await pool.query(
        `SELECT ppi.item_product_id AS product_id, ppi.quantity, ppi.display_order,
                ip.name, ip.slug, ip.price, ip.discount_price, ip.stock_quantity, ip.is_active,
                c.name AS category_name,
                (SELECT image_url FROM product_images WHERE product_id = ip.id ORDER BY is_primary DESC, display_order ASC, id ASC LIMIT 1) AS primary_image
         FROM product_pack_items ppi
         INNER JOIN products ip ON ip.id = ppi.item_product_id
         LEFT JOIN categories c ON ip.category_id = c.id
         WHERE ppi.pack_product_id = ?
         ORDER BY ppi.display_order ASC, ppi.id ASC`,
        [product.id]
      );
      product.pack_items = packItems;
    } else {
      product.pack_items = [];
    }

    // Always find active packs containing this product so they can be suggested
    const [containingPacks] = await pool.query(
      `SELECT p.id, p.name, p.slug, p.price, p.discount_price, p.stock_quantity, p.short_description,
              c.name AS category_name,
              (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, display_order ASC, id ASC LIMIT 1) AS primary_image,
              (SELECT COUNT(*) FROM product_pack_items WHERE pack_product_id = p.id) AS pack_items_count
       FROM product_pack_items ppi
       INNER JOIN products p ON p.id = ppi.pack_product_id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ppi.item_product_id = ? AND p.is_active = 1 AND p.is_pack = 1 AND p.id != ?
       ORDER BY p.is_featured DESC, p.views_count DESC, p.id DESC`,
      [product.id, product.id]
    );
    product.containing_packs = containingPacks;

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
         (category_id, country_id, name, slug, description, short_description, usage_routine, key_ingredients, price, discount_price, cost_price, stock_quantity, sku, is_active, is_featured, is_pack)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          validated.category_id,
          validated.country_id || null,
          validated.name,
          slug,
          validated.description || '',
          validated.short_description || '',
          validated.usage_routine || '',
          validated.key_ingredients || '',
          validated.price,
          validated.discount_price || null,
          validated.cost_price || 0,
          effectiveStock,
          sku,
          validated.is_active ? 1 : 0,
          validated.is_featured ? 1 : 0,
          validated.is_pack ? 1 : 0,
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

      // 2c. Insert pack items if product is a pack
      await syncProductPackItems(conn, productId, validated.is_pack, validated.pack_items);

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
          country_id = ?,
          name = ?, 
          slug = ?, 
          description = ?, 
          short_description = ?, 
          usage_routine = ?,
          key_ingredients = ?,
          price = ?, 
          discount_price = ?, 
          cost_price = ?, 
          stock_quantity = ?, 
          sku = ?, 
          is_active = ?, 
          is_featured = ?,
          is_pack = ?
        WHERE id = ?`,
        [
          validated.category_id,
          validated.country_id || null,
          validated.name,
          slug,
          validated.description || '',
          validated.short_description || '',
          validated.usage_routine || '',
          validated.key_ingredients || '',
          validated.price,
          validated.discount_price || null,
          validated.cost_price || 0,
          newStock,
          validated.sku || currentProduct.sku,
          validated.is_active ? 1 : 0,
          validated.is_featured ? 1 : 0,
          validated.is_pack ? 1 : 0,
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

      // Sync pack items
      if (!validated.is_pack || Array.isArray(req.body.pack_items)) {
        await syncProductPackItems(conn, id, validated.is_pack, validated.pack_items || []);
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

const { processAndSaveProductImage } = require('../services/imageService');

// Image upload helper with automatic WebP compression & resizing
async function uploadImage(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: 'Aucun fichier image reçu.' });
    }

    const result = await processAndSaveProductImage(req.file.buffer, req.file.originalname);

    return res.json({
      success: true,
      imageUrl: result.imageUrl,
      fullUrl: `${req.protocol}://${req.get('host')}${result.imageUrl}`,
      stats: {
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
        savedPercent: result.savedPercent,
        width: result.width,
        height: result.height,
        format: result.format,
      },
    });
  } catch (err) {
    next(err);
  }
}

function parseCsvLine(line, delimiter = ';') {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(csvText) {
  const cleaned = String(csvText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const delimiter = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const headers = parseCsvLine(firstLine, delimiter).map((h) => h.toLowerCase().replace(/\s+/g, '_'));

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] !== undefined ? values[idx] : '';
    });
    rows.push(obj);
  }
  return rows;
}

// Admin: Export products as Excel-friendly CSV
async function exportProductsCsv(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const [rows] = await pool.query(`
      SELECT p.id, p.sku, p.name, c.name AS category_name, p.price, p.discount_price, p.cost_price,
             p.stock_quantity, p.is_active, p.is_featured, p.short_description, p.usage_routine, p.key_ingredients
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ORDER BY p.id ASC
    `);

    const headers = [
      'sku',
      'name',
      'category_name',
      'price',
      'discount_price',
      'cost_price',
      'stock_quantity',
      'is_active',
      'is_featured',
      'short_description',
      'usage_routine',
      'key_ingredients',
    ];
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const csvLines = [
      headers.join(';'),
      ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(';')),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="lora-products-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send('\uFEFF' + csvLines.join('\n'));
  } catch (err) {
    next(err);
  }
}

// Admin: Bulk import/update products from CSV or JSON rows
async function importProductsCsv(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const inputRows = Array.isArray(req.body.rows) ? req.body.rows : parseCsvText(req.body.csv);
    if (!inputRows || inputRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune ligne valide trouvée dans le fichier CSV.' });
    }

    const [categories] = await pool.query('SELECT id, name FROM categories');
    const catByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c.id]));
    const defaultCatId = categories[0]?.id || 1;

    let created = 0;
    let updated = 0;
    const errors = [];

    for (let idx = 0; idx < inputRows.length; idx++) {
      const row = inputRows[idx];
      const lineNum = idx + 2;
      const sku = String(row.sku || '').trim();
      const name = String(row.name || '').trim();
      const price = parseFloat(row.price);

      if (!name && !sku) {
        errors.push(`Ligne ${lineNum}: nom ou SKU requis`);
        continue;
      }
      if (Number.isNaN(price) || price <= 0) {
        errors.push(`Ligne ${lineNum} (${name || sku}): prix invalide`);
        continue;
      }

      const discountPrice = row.discount_price !== '' && row.discount_price != null ? parseFloat(row.discount_price) : null;
      const costPrice = row.cost_price !== '' && row.cost_price != null ? parseFloat(row.cost_price) || 0 : 0;
      const stockQty = row.stock_quantity !== '' && row.stock_quantity != null ? Math.max(0, parseInt(row.stock_quantity, 10) || 0) : 0;
      const isActive = String(row.is_active ?? '1').trim() === '0' || String(row.is_active).toLowerCase() === 'false' ? 0 : 1;
      const isFeatured = String(row.is_featured ?? '0').trim() === '1' || String(row.is_featured).toLowerCase() === 'true' ? 1 : 0;
      const catId = row.category_id
        ? parseInt(row.category_id, 10) || defaultCatId
        : catByName.get(String(row.category_name || '').trim().toLowerCase()) || defaultCatId;

      try {
        let existingRows = [];
        if (sku) {
          [existingRows] = await pool.query('SELECT id FROM products WHERE sku = ?', [sku]);
        }

        if (existingRows.length > 0) {
          const prodId = existingRows[0].id;
          await pool.query(
            `UPDATE products
             SET name = COALESCE(NULLIF(?, ''), name),
                 category_id = ?,
                 price = ?,
                 discount_price = ?,
                 cost_price = ?,
                 stock_quantity = ?,
                 is_active = ?,
                 is_featured = ?,
                 short_description = COALESCE(NULLIF(?, ''), short_description),
                 usage_routine = COALESCE(NULLIF(?, ''), usage_routine),
                 key_ingredients = COALESCE(NULLIF(?, ''), key_ingredients)
             WHERE id = ?`,
            [
              name,
              catId,
              price,
              discountPrice && !Number.isNaN(discountPrice) ? discountPrice : null,
              costPrice,
              stockQty,
              isActive,
              isFeatured,
              String(row.short_description || ''),
              String(row.usage_routine || ''),
              String(row.key_ingredients || ''),
              prodId,
            ]
          );
          updated++;
        } else {
          let baseSlug = slugify(name || sku);
          let slug = baseSlug;
          let counter = 1;
          while (true) {
            const [conflict] = await pool.query('SELECT id FROM products WHERE slug = ?', [slug]);
            if (conflict.length === 0) break;
            slug = `${baseSlug}-${counter++}`;
          }
          const finalSku = sku || `LORA-${Date.now().toString().slice(-6)}-${idx}`;
          await pool.query(
            `INSERT INTO products
             (category_id, name, slug, description, short_description, usage_routine, key_ingredients, price, discount_price, cost_price, stock_quantity, sku, is_active, is_featured, is_pack)
             VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            [
              catId,
              name || finalSku,
              slug,
              String(row.short_description || ''),
              String(row.usage_routine || ''),
              String(row.key_ingredients || ''),
              price,
              discountPrice && !Number.isNaN(discountPrice) ? discountPrice : null,
              costPrice,
              stockQty,
              finalSku,
              isActive,
              isFeatured,
            ]
          );
          created++;
        }
      } catch (rowErr) {
        errors.push(`Ligne ${lineNum} (${name || sku}): ${rowErr.message}`);
      }
    }

    await logActivity({
      actor: req.admin,
      action: 'products_bulk_import',
      entity: 'product',
      entityId: 0,
      details: `Import CSV produits : ${created} créé(s), ${updated} mis à jour`,
    });

    return res.json({
      success: true,
      created,
      updated,
      errors,
      message: `${created} produit(s) créé(s), ${updated} mis à jour.`,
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
  exportProductsCsv,
  importProductsCsv,
};
