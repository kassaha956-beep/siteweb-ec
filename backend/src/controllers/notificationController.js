const { pool } = require('../config/db');
const { ensureAllFeaturesSchema } = require('../config/ensureAllFeaturesSchema');

/**
 * Reads notifications generated exclusively by MySQL triggers
 * (`trg_notify_new_order` and `trg_notify_low_stock`).
 */
async function getNotifications(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const recipientType = req.admin.userType === 'worker' ? 'worker' : 'admin';
    const recipientId = req.admin.id;
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 50);

    const [rows] = await pool.query(
      `SELECT id, notif_type, order_id, order_reference, product_id, title, message, is_read, read_at, created_at
       FROM order_notifications
       WHERE recipient_type = ? AND recipient_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      [recipientType, recipientId, limit]
    );

    const [unreadRows] = await pool.query(
      `SELECT COUNT(*) AS unread_count
       FROM order_notifications
       WHERE recipient_type = ? AND recipient_id = ? AND is_read = 0`,
      [recipientType, recipientId]
    );

    return res.json({
      success: true,
      data: rows,
      unread_count: Number(unreadRows[0]?.unread_count || 0),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Server-Sent Events (SSE) stream pushing trigger-created notifications to the admin/worker UI.
 */
async function streamNotifications(req, res) {
  await ensureAllFeaturesSchema().catch(() => {});

  const recipientType = req.admin.userType === 'worker' ? 'worker' : 'admin';
  const recipientId = req.admin.id;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let lastSeenId = parseInt(req.query.lastId || '0', 10) || 0;
  if (lastSeenId === 0) {
    try {
      const [latest] = await pool.query(
        `SELECT COALESCE(MAX(id), 0) AS max_id
         FROM order_notifications
         WHERE recipient_type = ? AND recipient_id = ?`,
        [recipientType, recipientId]
      );
      lastSeenId = Number(latest[0]?.max_id || 0);
    } catch {
      lastSeenId = 0;
    }
  }

  let closed = false;

  const checkNewTriggerRows = async () => {
    if (closed) return;
    try {
      const [newRows] = await pool.query(
        `SELECT id, notif_type, order_id, order_reference, product_id, title, message, is_read, read_at, created_at
         FROM order_notifications
         WHERE recipient_type = ? AND recipient_id = ? AND id > ?
         ORDER BY id ASC`,
        [recipientType, recipientId, lastSeenId]
      );

      if (newRows.length > 0) {
        lastSeenId = newRows[newRows.length - 1].id;
        const [unreadRows] = await pool.query(
          `SELECT COUNT(*) AS unread_count
           FROM order_notifications
           WHERE recipient_type = ? AND recipient_id = ? AND is_read = 0`,
          [recipientType, recipientId]
        );
        res.write(
          `event: new_order_notification\ndata: ${JSON.stringify({
            notifications: newRows,
            unread_count: Number(unreadRows[0]?.unread_count || 0),
          })}\n\n`
        );
      }
    } catch (err) {
      console.error('Notification SSE error:', err.message);
    }
  };

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const intervalId = setInterval(checkNewTriggerRows, 2500);
  const heartbeatId = setInterval(() => {
    if (!closed) res.write(': keepalive\n\n');
  }, 20000);

  req.on('close', () => {
    closed = true;
    clearInterval(intervalId);
    clearInterval(heartbeatId);
  });
}

async function markAsRead(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const recipientType = req.admin.userType === 'worker' ? 'worker' : 'admin';
    const recipientId = req.admin.id;
    const notifId = parseInt(req.params.id, 10);

    await pool.query(
      `UPDATE order_notifications
       SET is_read = 1, read_at = COALESCE(read_at, NOW())
       WHERE id = ? AND recipient_type = ? AND recipient_id = ?`,
      [notifId, recipientType, recipientId]
    );

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    await ensureAllFeaturesSchema();
    const recipientType = req.admin.userType === 'worker' ? 'worker' : 'admin';
    const recipientId = req.admin.id;

    await pool.query(
      `UPDATE order_notifications
       SET is_read = 1, read_at = COALESCE(read_at, NOW())
       WHERE recipient_type = ? AND recipient_id = ? AND is_read = 0`,
      [recipientType, recipientId]
    );

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getNotifications,
  streamNotifications,
  markAsRead,
  markAllAsRead,
};
