const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');
const { workerCreateSchema, workerUpdateSchema } = require('../validators');
const { logActivity } = require('../services/auditService');

// Admin: Get roles & permissions metadata for worker creation
async function getWorkerMeta(req, res, next) {
  try {
    const [roles] = await pool.query('SELECT id, name, description FROM roles ORDER BY id ASC');
    const [permissions] = await pool.query(
      'SELECT id, module, action, description FROM permissions ORDER BY module ASC, id ASC'
    );
    const [rolePermissions] = await pool.query('SELECT role_id, permission_id FROM role_permissions');

    return res.json({
      success: true,
      data: {
        roles,
        permissions,
        rolePermissions,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Admin: List all workers with their role and permissions
async function getWorkers(req, res, next) {
  try {
    const [workers] = await pool.query(
      `SELECT w.id, w.username, w.email, w.full_name, w.role_id, r.name AS role_name,
              w.role, w.is_active, w.created_at, w.updated_at
       FROM workers w
       LEFT JOIN roles r ON w.role_id = r.id
       ORDER BY w.created_at DESC`
    );

    const [workerPerms] = await pool.query(
      `SELECT wp.worker_id, p.id, p.module, p.action, p.description
       FROM worker_permissions wp
       JOIN permissions p ON wp.permission_id = p.id`
    );

    const permsByWorker = {};
    for (const row of workerPerms) {
      if (!permsByWorker[row.worker_id]) {
        permsByWorker[row.worker_id] = [];
      }
      permsByWorker[row.worker_id].push({
        id: row.id,
        module: row.module,
        action: row.action,
        description: row.description,
      });
    }

    const enriched = workers.map((w) => ({
      ...w,
      permissions: permsByWorker[w.id] || [],
      permission_ids: (permsByWorker[w.id] || []).map((p) => p.id),
    }));

    return res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

// Admin: Create worker account + privileges
async function createWorker(req, res, next) {
  try {
    const validated = workerCreateSchema.parse(req.body);

    const [existing] = await pool.query(
      'SELECT id FROM workers WHERE username = ? OR email = ?',
      [validated.username, validated.email]
    );
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Un employé avec ce nom d'utilisateur ou cet email existe déjà.",
      });
    }

    const [existingAdmin] = await pool.query(
      'SELECT id FROM admins WHERE email = ?',
      [validated.email]
    );
    if (existingAdmin.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cet email est déjà utilisé par un administrateur.',
      });
    }

    const passwordHash = await bcrypt.hash(validated.password, 10);

    const createdId = await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `INSERT INTO workers (username, email, password_hash, full_name, role_id, role, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          validated.username,
          validated.email,
          passwordHash,
          validated.full_name,
          validated.role_id || null,
          validated.role,
          validated.is_active ? 1 : 0,
        ]
      );

      const workerId = result.insertId;
      const permIds = Array.from(new Set(validated.permission_ids || []));

      if (permIds.length > 0) {
        const values = permIds.map((pid) => [workerId, pid]);
        await conn.query(
          'INSERT INTO worker_permissions (worker_id, permission_id) VALUES ?',
          [values]
        );
      }

      return workerId;
    });

    const [created] = await pool.query(
      `SELECT w.id, w.username, w.email, w.full_name, w.role_id, r.name AS role_name,
              w.role, w.is_active, w.created_at, w.updated_at
       FROM workers w
       LEFT JOIN roles r ON w.role_id = r.id
       WHERE w.id = ?`,
      [createdId]
    );

    return res.status(201).json({
      success: true,
      message: 'Compte employé créé avec succès.',
      data: created[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Update worker account + privileges
async function updateWorker(req, res, next) {
  try {
    const { id } = req.params;
    const validated = workerUpdateSchema.parse(req.body);

    const [existing] = await pool.query('SELECT id FROM workers WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Employé introuvable.' });
    }

    const [duplicate] = await pool.query(
      'SELECT id FROM workers WHERE (username = ? OR email = ?) AND id != ?',
      [validated.username, validated.email, id]
    );
    if (duplicate.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Ce nom d'utilisateur ou cet email est déjà utilisé.",
      });
    }

    await withTransaction(async (conn) => {
      if (validated.password && validated.password.length >= 6) {
        const passwordHash = await bcrypt.hash(validated.password, 10);
        await conn.query(
          `UPDATE workers
           SET username = ?, email = ?, password_hash = ?, full_name = ?, role_id = ?, role = ?, is_active = ?
           WHERE id = ?`,
          [
            validated.username,
            validated.email,
            passwordHash,
            validated.full_name,
            validated.role_id || null,
            validated.role,
            validated.is_active ? 1 : 0,
            id,
          ]
        );
      } else {
        await conn.query(
          `UPDATE workers
           SET username = ?, email = ?, full_name = ?, role_id = ?, role = ?, is_active = ?
           WHERE id = ?`,
          [
            validated.username,
            validated.email,
            validated.full_name,
            validated.role_id || null,
            validated.role,
            validated.is_active ? 1 : 0,
            id,
          ]
        );
      }

      await conn.query('DELETE FROM worker_permissions WHERE worker_id = ?', [id]);
      const permIds = Array.from(new Set(validated.permission_ids || []));
      if (permIds.length > 0) {
        const values = permIds.map((pid) => [id, pid]);
        await conn.query(
          'INSERT INTO worker_permissions (worker_id, permission_id) VALUES ?',
          [values]
        );
      }
    });

    const [updated] = await pool.query(
      `SELECT w.id, w.username, w.email, w.full_name, w.role_id, r.name AS role_name,
              w.role, w.is_active, w.created_at, w.updated_at
       FROM workers w
       LEFT JOIN roles r ON w.role_id = r.id
       WHERE w.id = ?`,
      [id]
    );

    return res.json({
      success: true,
      message: 'Compte employé mis à jour avec succès.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Delete worker
async function deleteWorker(req, res, next) {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT id FROM workers WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Employé introuvable.' });
    }

    await pool.query('DELETE FROM workers WHERE id = ?', [id]);
    await logActivity({
      actor: req.admin,
      action: 'worker_deleted',
      entity: 'worker',
      entityId: Number(id),
      details: `Employé #${id} supprimé`,
    });
    return res.json({
      success: true,
      message: 'Employé supprimé avec succès.',
    });
  } catch (err) {
    next(err);
  }
}

// Admin: Get activity audit logs
async function getActivityLogs(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const limit = Math.min(200, Math.max(10, parseInt(req.query.limit || '60', 10)));
    const [logs] = await pool.query(
      `SELECT id, actor_type, actor_id, actor_name, action, entity, entity_id, details, created_at
       FROM activity_logs
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      [limit]
    );
    return res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getWorkerMeta,
  getWorkers,
  createWorker,
  updateWorker,
  deleteWorker,
  getActivityLogs,
};
