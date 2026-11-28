const { pool } = require('../config/db');
const { categorySchema } = require('../validators');

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

// Public: Get all active categories with recursive product counts, depth level, and tree order
async function getCategories(req, res, next) {
  try {
    const isAdmin = req.query.admin === 'true';
    let query = `
      SELECT c.*, parent.name AS parent_name, COUNT(p.id) AS direct_products_count
      FROM categories c
      LEFT JOIN categories parent ON c.parent_id = parent.id
      LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
    `;
    if (!isAdmin) {
      query += ' WHERE c.is_active = 1 ';
    }
    query += ' GROUP BY c.id ORDER BY c.id ASC';

    const [rows] = await pool.query(query);

    const byId = new Map();
    const childrenMap = new Map();
    for (const row of rows) {
      byId.set(row.id, row);
      if (!childrenMap.has(row.id)) childrenMap.set(row.id, []);
    }

    const roots = [];
    for (const row of rows) {
      if (row.parent_id && byId.has(row.parent_id)) {
        childrenMap.get(row.parent_id).push(row);
      } else {
        roots.push(row);
      }
    }

    const ordered = [];
    const buildNode = (node, level, ancestorNames) => {
      const children = childrenMap.get(node.id) || [];
      const pathNames = [...ancestorNames, node.name];
      const enrichedChildren = children.map((ch) => buildNode(ch, level + 1, pathNames));
      const descendantsCount = enrichedChildren.reduce((sum, ch) => sum + ch.products_count, 0);
      const directCount = Number(node.direct_products_count || 0);

      const enriched = {
        ...node,
        level,
        path: pathNames.join(' › '),
        direct_products_count: directCount,
        products_count: directCount + descendantsCount,
        subcategories: enrichedChildren,
      };
      return enriched;
    };

    const flattenDFS = (node) => {
      ordered.push(node);
      for (const ch of node.subcategories) {
        flattenDFS(ch);
      }
    };

    for (const root of roots) {
      const treeRoot = buildNode(root, 0, []);
      flattenDFS(treeRoot);
    }

    return res.json({ success: true, data: ordered });
  } catch (err) {
    next(err);
  }
}

// Public: Get single category by slug or id
async function getCategory(req, res, next) {
  try {
    const { idOrSlug } = req.params;
    const isNum = /^\d+$/.test(idOrSlug);

    const [rows] = await pool.query(
      `SELECT * FROM categories WHERE ${isNum ? 'id' : 'slug'} = ?`,
      [idOrSlug]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Catégorie introuvable.' });
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// Admin: Create category
async function createCategory(req, res, next) {
  try {
    const validated = categorySchema.parse(req.body);
    let baseSlug = slugify(validated.name);
    let slug = baseSlug;
    let counter = 1;

    // Check unique slug
    while (true) {
      const [existing] = await pool.query('SELECT id FROM categories WHERE slug = ?', [slug]);
      if (existing.length === 0) break;
      slug = `${baseSlug}-${counter++}`;
    }

    const [result] = await pool.query(
      'INSERT INTO categories (parent_id, name, slug, description, image_url, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [validated.parent_id || null, validated.name, slug, validated.description, validated.image_url, validated.is_active ? 1 : 0]
    );

    const [newCat] = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    return res.status(201).json({
      success: true,
      message: 'Catégorie créée avec succès.',
      data: newCat[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Update category
async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    const validated = categorySchema.parse(req.body);

    const [existing] = await pool.query('SELECT id, slug, name FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Catégorie introuvable.' });
    }

    let slug = existing[0].slug;
    if (existing[0].name !== validated.name) {
      let baseSlug = slugify(validated.name);
      slug = baseSlug;
      let counter = 1;
      while (true) {
        const [conflict] = await pool.query('SELECT id FROM categories WHERE slug = ? AND id != ?', [slug, id]);
        if (conflict.length === 0) break;
        slug = `${baseSlug}-${counter++}`;
      }
    }

    if (validated.parent_id) {
      const targetParentId = Number(validated.parent_id);
      if (targetParentId === Number(id)) {
        return res.status(400).json({
          success: false,
          message: 'Une catégorie ne peut pas être sa propre catégorie parente.',
        });
      }
      // Prevent assigning a descendant as parent (cycle check)
      const [allCats] = await pool.query('SELECT id, parent_id FROM categories');
      const parentLookup = new Map(allCats.map((c) => [c.id, c.parent_id]));
      let cursor = targetParentId;
      const visited = new Set();
      while (cursor && !visited.has(cursor)) {
        if (cursor === Number(id)) {
          return res.status(400).json({
            success: false,
            message: 'Impossible de déplacer une catégorie sous l\'une de ses propres sous-catégories.',
          });
        }
        visited.add(cursor);
        cursor = parentLookup.get(cursor);
      }
    }

    await pool.query(
      'UPDATE categories SET parent_id = ?, name = ?, slug = ?, description = ?, image_url = ?, is_active = ? WHERE id = ?',
      [validated.parent_id || null, validated.name, slug, validated.description, validated.image_url, validated.is_active ? 1 : 0, id]
    );

    const [updated] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    return res.json({
      success: true,
      message: 'Catégorie modifiée avec succès.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Delete category
async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;

    // Check if category has subcategories
    const [children] = await pool.query('SELECT COUNT(*) as count FROM categories WHERE parent_id = ?', [id]);
    if (children[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: `Impossible de supprimer cette catégorie car elle contient ${children[0].count} sous-catégorie(s). Supprimez ou déplacez d'abord ces sous-catégories.`,
      });
    }

    // Check if category contains products
    const [products] = await pool.query('SELECT COUNT(*) as count FROM products WHERE category_id = ?', [id]);
    if (products[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: `Impossible de supprimer cette catégorie car elle contient ${products[0].count} produit(s). Veuillez d'abord réassigner ou supprimer ces produits.`,
      });
    }

    await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Catégorie supprimée avec succès.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
