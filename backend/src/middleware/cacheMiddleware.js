/**
 * Lightweight bounded in-memory response cache for hot public GET endpoints.
 * Automatically bypassed for admin requests and invalidated on catalog/order mutations.
 */
const DEFAULT_TTL_MS = parseInt(process.env.API_CACHE_TTL_MS || '30000', 10);
const MAX_CACHE_ENTRIES = 300;

const cacheStore = new Map();

const CACHEABLE_PREFIXES = [
  '/api/products',
  '/api/categories',
  '/api/wilayas',
  '/api/banners',
  '/api/countries',
  '/api/seo/settings',
];

const INVALIDATION_PREFIXES = [
  '/api/products',
  '/api/categories',
  '/api/wilayas',
  '/api/banners',
  '/api/countries',
  '/api/seo',
  '/api/orders',
  '/api/admin/purchases',
  '/api/reviews',
];

function isCacheablePublicGet(req) {
  if (req.method !== 'GET') return false;
  if (req.query?.admin === 'true') return false;
  if (req.headers.authorization) return false;
  const cookieName = process.env.COOKIE_NAME || 'biyodo_admin_token';
  if (req.cookies && req.cookies[cookieName]) return false;
  if (req.originalUrl.includes('/admin/')) return false;
  return CACHEABLE_PREFIXES.some((prefix) => req.originalUrl.startsWith(prefix));
}

function invalidatePublicCache() {
  cacheStore.clear();
}

function publicApiCacheMiddleware(req, res, next) {
  // Invalidate cache after successful mutating operations
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (INVALIDATION_PREFIXES.some((prefix) => req.originalUrl.startsWith(prefix))) {
      res.on('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          invalidatePublicCache();
        }
      });
    }
    return next();
  }

  if (!isCacheablePublicGet(req)) {
    return next();
  }

  const key = req.originalUrl;
  const cached = cacheStore.get(key);
  const now = Date.now();

  if (cached && cached.expiresAt > now) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return res.status(cached.status).json(cached.body);
  }

  if (cached) {
    cacheStore.delete(key);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200 && body && body.success !== false) {
      if (cacheStore.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cacheStore.keys().next().value;
        if (oldestKey) cacheStore.delete(oldestKey);
      }
      cacheStore.set(key, {
        status: res.statusCode,
        body,
        expiresAt: Date.now() + DEFAULT_TTL_MS,
      });
      res.setHeader('X-Cache', 'MISS');
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    }
    return originalJson(body);
  };

  return next();
}

module.exports = {
  publicApiCacheMiddleware,
  invalidatePublicCache,
};
