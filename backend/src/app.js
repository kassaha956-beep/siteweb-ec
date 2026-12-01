const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { errorHandler, notFoundHandler } = require('./middleware/errorMiddleware');
const { globalApiLimiter, botShieldMiddleware } = require('./middleware/securityMiddleware');
const { publicApiCacheMiddleware } = require('./middleware/cacheMiddleware');

// Import routes
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const orderRoutes = require('./routes/orderRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const wilayaRoutes = require('./routes/wilayaRoutes');
const couponRoutes = require('./routes/couponRoutes');
const statisticsRoutes = require('./routes/statisticsRoutes');
const workerRoutes = require('./routes/workerRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const bannerRoutes = require('./routes/bannerRoutes');
const countryRoutes = require('./routes/countryRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const seoRoutes = require('./routes/seoRoutes');
const blacklistRoutes = require('./routes/blacklistRoutes');
const { ensureAllFeaturesSchema } = require('./config/ensureAllFeaturesSchema');
const { ensurePerformanceIndexes } = require('./config/ensurePerformanceIndexes');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy headers (Apache / LiteSpeed / cPanel shared hosting)
app.set('trust proxy', 1);

// Security Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

const envOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([
  ...envOrigins,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]));

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(null, true); // Keep permissive unless strict CORS is enforced
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Gzip / deflate response compression (skip SSE stream endpoints)
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.path.endsWith('/stream')) return false;
    return compression.filter(req, res);
  },
}));

// Parsers & logging (strict 1mb JSON limit to prevent memory-exhaustion DDoS)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined', { skip: (req, res) => res.statusCode < 400 }));
} else if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(botShieldMiddleware);

// Static directory for uploaded images (mounted on both /uploads and /api/uploads for cPanel /api routing)
const uploadsStatic = express.static(path.join(__dirname, '../uploads'), {
  maxAge: '30d',
  etag: true,
  immutable: true,
});
app.use('/uploads', uploadsStatic);
app.use('/api/uploads', uploadsStatic);

// Health check endpoints (both / and /api and /api/health for cPanel/Passenger compatibility)
app.get(['/', '/api', '/api/health'], (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'LORA beauty E-Commerce REST API',
  });
});

// Apply global DDoS rate limit, short-TTL public read cache, and no-store for private/admin routes
app.use('/api', globalApiLimiter, publicApiCacheMiddleware, (req, res, next) => {
  if (!res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  }
  next();
});

// API Routes mounting
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin/inventory', inventoryRoutes);
app.use('/api/wilayas', wilayaRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/admin/statistics', statisticsRoutes);
app.use('/api/admin/workers', workerRoutes);
app.use('/api/admin/notifications', notificationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/countries', countryRoutes);
app.use('/api/admin/purchases', purchaseRoutes);
app.use('/api/admin/suppliers', supplierRoutes);
app.use('/api/admin/expenses', expenseRoutes);
app.use('/api/seo', seoRoutes);
app.use('/api/admin/blacklist', blacklistRoutes);

// Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server only when run directly
if (process.env.NODE_ENV !== 'test') {
  ensureAllFeaturesSchema()
    .then(() => ensurePerformanceIndexes())
    .catch((err) => {
      console.error('Database schema/index init warning:', err.message);
    });
  const server = app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 LORA beauty Backend Server running on http://localhost:${PORT}`);
    console.log(`📡 Connected to MySQL database "${process.env.DB_NAME || 'ecommerce_db'}"`);
    console.log(`======================================================\n`);
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = 30000;
}

module.exports = app;
