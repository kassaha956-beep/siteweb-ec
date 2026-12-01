const { pool } = require('../config/db');

// In-memory sliding window for IP order velocity (fast, zero-DB overhead)
const ipOrderTimestamps = new Map();
const IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_ORDERS_PER_IP_PER_HOUR = 6;

/**
 * Normalizes Algerian phone numbers to canonical 0XXXXXXXXX format.
 * Supports +213..., 00213..., 05/06/07..., and 02/03/04... landlines.
 */
function normalizeAlgerianPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/[\s\-().]/g, '');
  if (digits.startsWith('+213')) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('00213')) {
    digits = '0' + digits.slice(5);
  }
  return digits;
}

/**
 * Validates that a phone number is a plausible Algerian mobile/landline
 * and not an obvious fake pattern (0555555555, 0123456789, etc.).
 */
function isValidAlgerianPhone(normalized) {
  // Mobile: 05 / 06 / 07 + 8 digits (total 10)
  // Landline: 02 / 03 / 04 + 7 digits (total 9)
  const isMobile = /^0[567]\d{8}$/.test(normalized);
  const isLandline = /^0[234]\d{7}$/.test(normalized);
  if (!isMobile && !isLandline) return false;

  // Reject all identical digits after prefix (e.g. 0555555555, 0600000000)
  const body = normalized.slice(2);
  if (/^(\d)\1+$/.test(body)) return false;

  // Reject sequential digits
  if (
    normalized === '0512345678' ||
    normalized === '0612345678' ||
    normalized === '0712345678' ||
    normalized === '0587654321'
  ) {
    return false;
  }

  return true;
}

/**
 * Checks for fake-order patterns:
 * 1. Invalid / junk phone numbers
 * 2. Duplicate order cooldown (same phone within 5 minutes)
 * 3. Too many unconfirmed pending orders for the same phone (>= 3 in 24h)
 * 4. Serial fake-order abuser (>= 3 cancelled orders and 0 delivered)
 * 5. IP velocity (>= 6 orders/hour)
 */
async function validateOrderAntiFraud({ phone, clientIp }) {
  const normalizedPhone = normalizeAlgerianPhone(phone);

  if (!isValidAlgerianPhone(normalizedPhone)) {
    const err = new Error(
      'Numéro de téléphone algérien invalide (ex: 05XX XX XX XX, 06XX XX XX XX ou 07XX XX XX XX).'
    );
    err.statusCode = 400;
    throw err;
  }

  // Check manual phone blacklist
  const [blacklisted] = await pool.query(
    'SELECT id FROM phone_blacklist WHERE phone = ? LIMIT 1',
    [normalizedPhone]
  );
  if (blacklisted.length > 0) {
    const err = new Error(
      'Ce numéro est temporairement bloqué. Veuillez contacter notre service client par téléphone.'
    );
    err.statusCode = 403;
    throw err;
  }

  // IP velocity check
  if (clientIp && clientIp !== 'unknown') {
    const now = Date.now();
    const history = (ipOrderTimestamps.get(clientIp) || []).filter(
      (ts) => now - ts < IP_WINDOW_MS
    );
    if (history.length >= MAX_ORDERS_PER_IP_PER_HOUR) {
      const err = new Error(
        'Trop de commandes effectuées depuis cette connexion. Veuillez patienter avant de commander à nouveau.'
      );
      err.statusCode = 429;
      throw err;
    }
    history.push(now);
    ipOrderTimestamps.set(clientIp, history);
  }

  // Check last 5 minutes duplicate cooldown for same phone
  const [recentDup] = await pool.query(
    `SELECT id
     FROM orders
     WHERE phone = ? AND status = 'pending' AND created_at >= (NOW() - INTERVAL 5 MINUTE)
     LIMIT 1`,
    [normalizedPhone]
  );

  if (recentDup.length > 0) {
    const err = new Error(
      'Une commande avec ce numéro vient déjà d’être enregistrée. Veuillez patienter quelques minutes.'
    );
    err.statusCode = 429;
    throw err;
  }

  // Check active pending orders in last 24h for same phone
  const [pendingStats] = await pool.query(
    `SELECT COUNT(*) AS pending_count
     FROM orders
     WHERE phone = ? AND status = 'pending' AND created_at >= (NOW() - INTERVAL 24 HOUR)`,
    [normalizedPhone]
  );

  if (Number(pendingStats[0]?.pending_count || 0) >= 3) {
    const err = new Error(
      'Vous avez déjà plusieurs commandes en attente de confirmation. Notre équipe vous contactera sous peu.'
    );
    err.statusCode = 429;
    throw err;
  }

  // Check serial fake-order history (many cancelled, 0 delivered)
  const [historyStats] = await pool.query(
    `SELECT
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_count,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count
     FROM orders
     WHERE phone = ?`,
    [normalizedPhone]
  );

  const cancelledCount = Number(historyStats[0]?.cancelled_count || 0);
  const deliveredCount = Number(historyStats[0]?.delivered_count || 0);
  if (cancelledCount >= 3 && deliveredCount === 0) {
    const err = new Error(
      'Impossible de valider cette commande automatiquement. Veuillez contacter notre service client par téléphone.'
    );
    err.statusCode = 403;
    throw err;
  }

  return normalizedPhone;
}

module.exports = {
  normalizeAlgerianPhone,
  isValidAlgerianPhone,
  validateOrderAntiFraud,
};
