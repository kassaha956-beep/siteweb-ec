const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { adminLoginSchema } = require('../validators');

async function login(req, res, next) {
  try {
    const validated = adminLoginSchema.parse(req.body);

    const [rows] = await pool.query(
      'SELECT id, username, email, password_hash, full_name, role, is_active FROM admins WHERE email = ?',
      [validated.email]
    );

    let account = null;
    let userType = 'admin';
    let permissions = ['*'];

    if (rows.length > 0) {
      account = rows[0];
    } else {
      const [workerRows] = await pool.query(
        `SELECT w.id, w.username, w.email, w.password_hash, w.full_name, w.role, w.role_id,
                r.name AS role_name, w.is_active
         FROM workers w
         LEFT JOIN roles r ON w.role_id = r.id
         WHERE w.email = ?`,
        [validated.email]
      );
      if (workerRows.length > 0) {
        account = workerRows[0];
        userType = 'worker';
      }
    }

    if (!account) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants invalides.',
      });
    }

    if (!account.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Ce compte administrateur est désactivé.',
      });
    }

    const isMatch = await bcrypt.compare(validated.password, account.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants invalides.',
      });
    }

    if (userType === 'worker') {
      const [permRows] = await pool.query(
        `SELECT DISTINCT p.module, p.action
         FROM worker_permissions wp
         JOIN permissions p ON wp.permission_id = p.id
         WHERE wp.worker_id = ?`,
        [account.id]
      );
      permissions = permRows.map((p) => `${p.module}:${p.action}`);
    }

    const token = jwt.sign(
      { id: account.id, email: account.email, role: account.role_name || account.role, userType },
      process.env.JWT_SECRET || 'biyodo_super_secret_jwt_key_2026_xyz!#secure',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.cookie(process.env.COOKIE_NAME || 'biyodo_admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      success: true,
      message: 'Connexion réussie.',
      token,
      admin: {
        id: account.id,
        username: account.username,
        email: account.email,
        full_name: account.full_name,
        role: account.role_name || account.role,
        userType,
        permissions,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res) {
  res.clearCookie(process.env.COOKIE_NAME || 'biyodo_admin_token');
  return res.json({
    success: true,
    message: 'Déconnexion effectuée.',
  });
}

async function getMe(req, res) {
  return res.json({
    success: true,
    admin: req.admin,
  });
}

module.exports = {
  login,
  logout,
  getMe,
};
