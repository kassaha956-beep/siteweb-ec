const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { pool } = require('../config/db');
const { adminLoginSchema } = require('../validators');
const { logActivity } = require('../services/auditService');

function getCookieOptions(req) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd ? isHttps : false,
    sameSite: isProd && isHttps ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

async function login(req, res, next) {
  try {
    const validated = adminLoginSchema.parse(req.body);

    const identifier = validated.email.trim();
    const [rows] = await pool.query(
      'SELECT id, username, email, password_hash, full_name, role, is_active FROM admins WHERE email = ? OR username = ?',
      [identifier, identifier]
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
         WHERE w.email = ? OR w.username = ?`,
        [identifier, identifier]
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

    res.cookie(process.env.COOKIE_NAME || 'biyodo_admin_token', token, getCookieOptions(req));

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
  const { maxAge, ...clearOpts } = getCookieOptions(req);
  res.clearCookie(process.env.COOKIE_NAME || 'biyodo_admin_token', clearOpts);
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

const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Nom complet requis').max(120),
  username: z.string().trim().min(2, 'Nom d’utilisateur requis').max(80),
  email: z.string().trim().email('Email invalide'),
  current_password: z.string().optional().default(''),
  new_password: z.string().optional().default(''),
});

async function updateProfile(req, res, next) {
  try {
    const validated = profileUpdateSchema.parse(req.body);
    const table = req.admin.userType === 'worker' ? 'workers' : 'admins';

    const [rows] = await pool.query(
      `SELECT id, password_hash FROM ${table} WHERE id = ?`,
      [req.admin.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }

    const [dupRows] = await pool.query(
      `SELECT id FROM ${table} WHERE (email = ? OR username = ?) AND id != ?`,
      [validated.email, validated.username, req.admin.id]
    );
    if (dupRows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cet email ou nom d’utilisateur est déjà utilisé.',
      });
    }

    let nextPasswordHash = rows[0].password_hash;
    if (validated.new_password && validated.new_password.trim() !== '') {
      if (validated.new_password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
        });
      }
      if (!validated.current_password) {
        return res.status(400).json({
          success: false,
          message: 'Veuillez saisir votre mot de passe actuel.',
        });
      }
      const isValid = await bcrypt.compare(validated.current_password, rows[0].password_hash);
      if (!isValid) {
        return res.status(400).json({
          success: false,
          message: 'Mot de passe actuel incorrect.',
        });
      }
      nextPasswordHash = await bcrypt.hash(validated.new_password, 10);
    }

    await pool.query(
      `UPDATE ${table} SET full_name = ?, username = ?, email = ?, password_hash = ? WHERE id = ?`,
      [validated.full_name, validated.username, validated.email, nextPasswordHash, req.admin.id]
    );

    await logActivity({
      actor: req.admin,
      action: 'profile_updated',
      entity: 'account',
      entityId: req.admin.id,
      details: `Profil mis à jour (${validated.email})`,
    });

    return res.json({
      success: true,
      message: 'Profil mis à jour avec succès.',
      admin: {
        ...req.admin,
        full_name: validated.full_name,
        username: validated.username,
        email: validated.email,
      },
    });
  } catch (err) {
    next(err);
  }
}

function requireSuperAdmin(req, res) {
  if (req.admin?.userType !== 'admin') {
    res.status(403).json({
      success: false,
      message: 'Action réservée aux administrateurs principaux.',
    });
    return false;
  }
  return true;
}

async function listAdmins(req, res, next) {
  try {
    if (!requireSuperAdmin(req, res)) return;
    const [rows] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, created_at FROM admins ORDER BY id ASC'
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

const createAdminSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  username: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(6, 'Mot de passe min. 6 caractères'),
  role: z.string().trim().max(50).optional().default('super_admin'),
});

async function createAdminAccount(req, res, next) {
  try {
    if (!requireSuperAdmin(req, res)) return;
    const validated = createAdminSchema.parse(req.body);

    const [dup] = await pool.query('SELECT id FROM admins WHERE email = ? OR username = ?', [
      validated.email,
      validated.username,
    ]);
    if (dup.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email ou nom d’utilisateur déjà utilisé.',
      });
    }

    const passwordHash = await bcrypt.hash(validated.password, 10);
    const [result] = await pool.query(
      'INSERT INTO admins (username, email, password_hash, full_name, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [validated.username, validated.email, passwordHash, validated.full_name, validated.role]
    );

    await logActivity({
      actor: req.admin,
      action: 'admin_created',
      entity: 'admin',
      entityId: result.insertId,
      details: `Compte admin créé : ${validated.email}`,
    });

    const [rows] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, created_at FROM admins WHERE id = ?',
      [result.insertId]
    );
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateAdminAccount(req, res, next) {
  try {
    if (!requireSuperAdmin(req, res)) return;
    const { id } = req.params;
    const { full_name, role, is_active, new_password } = req.body;

    const [rows] = await pool.query('SELECT * FROM admins WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Administrateur introuvable.' });
    }
    const target = rows[0];

    if (Number(id) === req.admin.id && is_active === false) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas désactiver votre propre compte.',
      });
    }

    let passwordHash = target.password_hash;
    if (new_password && String(new_password).trim() !== '') {
      if (String(new_password).length < 6) {
        return res.status(400).json({ success: false, message: 'Mot de passe min. 6 caractères.' });
      }
      passwordHash = await bcrypt.hash(String(new_password), 10);
    }

    await pool.query(
      'UPDATE admins SET full_name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
      [
        full_name !== undefined ? String(full_name).trim() : target.full_name,
        role !== undefined ? String(role).trim() : target.role,
        is_active !== undefined ? (is_active ? 1 : 0) : target.is_active,
        passwordHash,
        id,
      ]
    );

    const [updated] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, created_at FROM admins WHERE id = ?',
      [id]
    );
    return res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteAdminAccount(req, res, next) {
  try {
    if (!requireSuperAdmin(req, res)) return;
    const { id } = req.params;

    if (Number(id) === req.admin.id) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas supprimer votre propre compte.',
      });
    }

    const [activeAdmins] = await pool.query('SELECT COUNT(id) AS cnt FROM admins WHERE is_active = 1');
    if (activeAdmins[0].cnt <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Impossible de supprimer le dernier administrateur actif.',
      });
    }

    await pool.query('DELETE FROM admins WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Compte administrateur supprimé.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  logout,
  getMe,
  updateProfile,
  listAdmins,
  createAdminAccount,
  updateAdminAccount,
  deleteAdminAccount,
};
