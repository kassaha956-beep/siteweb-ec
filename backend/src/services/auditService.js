const { pool } = require('../config/db');

/**
 * Records an admin or worker action into `activity_logs`.
 * Failures are logged silently so auditing never breaks primary business flows.
 */
async function logActivity({ actor, action, entity, entityId = null, details = '' }) {
  try {
    const actorType = actor?.userType === 'worker' ? 'worker' : actor ? 'admin' : 'system';
    const actorId = actor?.id || null;
    const actorName = actor?.full_name || actor?.username || 'Système';

    await pool.query(
      `INSERT INTO activity_logs (actor_type, actor_id, actor_name, action, entity, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [actorType, actorId, actorName, action, entity, entityId, String(details || '').slice(0, 500)]
    );
  } catch (err) {
    console.error('Activity log warning:', err.message);
  }
}

module.exports = {
  logActivity,
};
