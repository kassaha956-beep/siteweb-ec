const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function requireAdminAuth(req, res, next) {
  try {
    let token = null;

    // Check cookies first
    if (req.cookies && req.cookies[process.env.COOKIE_NAME || 'biyodo_admin_token']) {
      token = req.cookies[process.env.COOKIE_NAME || 'biyodo_admin_token'];
    }

    // Check Authorization header fallback
    if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // Check query token fallback (for EventSource SSE)
    if (!token && req.query && typeof req.query.token === 'string' && req.query.token.trim() !== '') {
      token = req.query.token.trim();
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Accès non autorisé. Veuillez vous connecter en tant qu'administrateur.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'biyodo_super_secret_jwt_key_2026_xyz!#secure');

    if (decoded.userType === 'worker') {
      const [workers] = await pool.query(
        `SELECT w.id, w.username, w.email, w.full_name, w.role, w.role_id,
                r.name AS role_name, w.is_active
         FROM workers w
         LEFT JOIN roles r ON w.role_id = r.id
         WHERE w.id = ?`,
        [decoded.id]
      );

      if (workers.length === 0 || !workers[0].is_active) {
        return res.status(401).json({
          success: false,
          message: 'Compte employé inactif ou introuvable.',
        });
      }

      const [permRows] = await pool.query(
        `SELECT DISTINCT p.module, p.action
         FROM worker_permissions wp
         JOIN permissions p ON wp.permission_id = p.id
         WHERE wp.worker_id = ?`,
        [workers[0].id]
      );

      req.admin = {
        id: workers[0].id,
        username: workers[0].username,
        email: workers[0].email,
        full_name: workers[0].full_name,
        role: workers[0].role_name || workers[0].role,
        userType: 'worker',
        is_active: workers[0].is_active,
        permissions: permRows.map((p) => `${p.module}:${p.action}`),
      };
      return next();
    }

    const [admins] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active FROM admins WHERE id = ?',
      [decoded.id]
    );

    if (admins.length === 0 || !admins[0].is_active) {
      return res.status(401).json({
        success: false,
        message: 'Compte administrateur inactif ou introuvable.',
      });
    }

    req.admin = {
      ...admins[0],
      userType: 'admin',
      permissions: ['*'],
    };
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Session expirée ou invalide. Veuillez vous reconnecter.',
    });
  }
}

function requirePermission(moduleName, actionName) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ success: false, message: 'Non authentifié.' });
    }
    const perms = req.admin.permissions || [];
    if (perms.includes('*') || perms.includes(`${moduleName}:${actionName}`)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: "Vous n'avez pas la permission requise pour cette action.",
    });
  };
}

module.exports = {
  requireAdminAuth,
  requirePermission,
};
