const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return ipKeyGenerator(req);
}

function rateLimitHandler(message) {
  return (req, res) => {
    res.status(429).json({
      success: false,
      message,
    });
  };
}

// 1. Global API DDoS / flood protection (high enough for 4G carrier NAT & concurrent storefront loads)
const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: parseInt(process.env.GLOBAL_RATE_LIMIT_MAX || '600', 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  skip: (req) => req.path === '/health' || req.path === '/api/health',
  handler: rateLimitHandler(
    'Trop de requêtes détectées. Veuillez patienter une minute avant de réessayer.'
  ),
});

// 2. Strict brute-force protection on admin/worker login
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  handler: rateLimitHandler(
    'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.'
  ),
});

// 3. Anti-bot / anti-spam-order protection on checkout (burst + daily cap)
const orderBurstLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  handler: rateLimitHandler(
    'Vous avez soumis trop de commandes récemment. Veuillez patienter 15 minutes.'
  ),
});

const orderDailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  handler: rateLimitHandler(
    'Limite quotidienne de commandes atteinte depuis cette connexion.'
  ),
});

// 4. Public write/lookup protection (coupons, reviews, order tracking)
const publicActionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIp,
  handler: rateLimitHandler(
    'Trop de requêtes sur cette action. Veuillez patienter quelques minutes.'
  ),
});

// 5. Block known vulnerability scanners / automated attack user-agents
const MALICIOUS_UA_PATTERN = /(sqlmap|nikto|nessus|masscan|zgrab|nmap|acunetix|havij|dirbuster|gobuster|wpscan)/i;

function botShieldMiddleware(req, res, next) {
  const ua = req.headers['user-agent'] || '';
  if (MALICIOUS_UA_PATTERN.test(ua)) {
    return res.status(403).json({
      success: false,
      message: 'Accès refusé.',
    });
  }
  next();
}

// 6. Checkout-specific bot trap (honeypot + minimum fill time + User-Agent check)
function checkoutBotGuard(req, res, next) {
  const ua = req.headers['user-agent'] || '';
  if (!ua.trim() || /(scrapy|python-requests|go-http-client|libwww-perl)/i.test(ua)) {
    return res.status(403).json({
      success: false,
      message: 'Soumission automatisée bloquée.',
    });
  }

  // Honeypot field: real users never see or fill it
  if (req.body && typeof req.body.website === 'string' && req.body.website.trim() !== '') {
    return res.status(400).json({
      success: false,
      message: 'Validation de sécurité échouée.',
    });
  }

  // Minimum human form-fill duration (2.5 seconds)
  if (req.body && req.body.form_started_at !== undefined) {
    const startedAt = Number(req.body.form_started_at);
    if (!Number.isFinite(startedAt) || Date.now() - startedAt < 2500) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez prendre quelques secondes pour vérifier vos informations avant de commander.',
      });
    }
  }

  next();
}

module.exports = {
  getClientIp,
  globalApiLimiter,
  authLimiter,
  orderBurstLimiter,
  orderDailyLimiter,
  publicActionLimiter,
  botShieldMiddleware,
  checkoutBotGuard,
};
