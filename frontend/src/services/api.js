import axios from 'axios';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveImageUrl(url, fallback = 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80') {
  if (!url) return fallback;
  if (url.startsWith('/uploads/')) return `${API_BASE_URL}${url}`;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/uploads\//i.test(url)) {
    return `${API_BASE_URL}${url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, '')}`;
  }
  return url;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('biyodo_admin_token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      !error.config?.url?.includes('/auth/login')
    ) {
      localStorage.removeItem('biyodo_admin_token');
      localStorage.removeItem('biyodo_admin_user');
    }
    return Promise.reject(error);
  }
);

export const productService = {
  getProducts: (params) => api.get('/products', { params }),
  getFeatured: (limit = 8) => api.get('/products/featured', { params: { limit } }),
  getSuggestions: (params) => api.get('/products/suggestions', { params }),
  getProduct: (idOrSlug, params) => api.get(`/products/${idOrSlug}`, { params }),
};

export const categoryService = {
  getCategories: (params) => api.get('/categories', { params }),
  getCategory: (idOrSlug) => api.get(`/categories/${idOrSlug}`),
};

export const wilayaService = {
  getWilayas: (params) => api.get('/wilayas', { params }),
  getWilaya: (id) => api.get(`/wilayas/${id}`),
  getCommunes: (wilayaId) => api.get(`/wilayas/${wilayaId}/communes`),
};

export const orderService = {
  createOrder: (orderData) => api.post('/orders', orderData),
  trackOrder: (reference, phone) => api.get('/orders/track', { params: { reference, phone } }),
};

export const reviewService = {
  getProductReviews: (productId) => api.get(`/reviews/product/${productId}`),
  submitReview: (productId, data) => api.post(`/reviews/product/${productId}`, data),
};

export const couponService = {
  validateCoupon: (code, subtotal) => api.post('/coupons/validate', { code, subtotal }),
};

export const bannerService = {
  getBanners: () => api.get('/banners'),
};

export const countryService = {
  getCountries: (params) => api.get('/countries', { params }),
};

export const seoService = {
  getSettings: () => api.get('/seo/settings'),
};

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
};

export const adminService = {
  // Products
  createProduct: (data) => api.post('/products', data),
  updateProduct: (id, data) => api.put(`/products/${id}`, data),
  deleteProduct: (id) => api.delete(`/products/${id}`),
  uploadImage: (formData) => api.post('/products/upload', formData, {
    headers: { 'Content-Type': undefined },
  }),

  // Categories
  createCategory: (data) => api.post('/categories', data),
  updateCategory: (id, data) => api.put(`/categories/${id}`, data),
  deleteCategory: (id) => api.delete(`/categories/${id}`),

  // Orders
  getOrders: (params) => api.get('/orders/admin/all', { params }),
  getOrder: (id) => api.get(`/orders/admin/${id}`),
  updateOrderStatus: (id, data) => api.put(`/orders/admin/${id}/status`, data),
  assignOrder: (id, data) => api.put(`/orders/admin/${id}/assign`, data),

  // Inventory
  getInventory: (params) => api.get('/admin/inventory', { params }),
  getMovements: (params) => api.get('/admin/inventory/movements', { params }),
  adjustStock: (data) => api.post('/admin/inventory/adjust', data),

  // Wilayas
  updateWilaya: (id, data) => api.put(`/wilayas/${id}`, data),

  // Coupons
  getCoupons: () => api.get('/coupons'),
  createCoupon: (data) => api.post('/coupons', data),
  updateCoupon: (id, data) => api.put(`/coupons/${id}`, data),
  deleteCoupon: (id) => api.delete(`/coupons/${id}`),

  // Statistics
  getOverview: () => api.get('/admin/statistics/overview'),
  getSalesReports: (params) => api.get('/admin/statistics/sales', { params }),
  getProductReports: () => api.get('/admin/statistics/products'),

  // Workers
  getWorkerMeta: () => api.get('/admin/workers/meta'),
  getWorkers: () => api.get('/admin/workers'),
  getActivityLogs: (params) => api.get('/admin/workers/activity', { params }),
  createWorker: (data) => api.post('/admin/workers', data),
  updateWorker: (id, data) => api.put(`/admin/workers/${id}`, data),
  deleteWorker: (id) => api.delete(`/admin/workers/${id}`),

  // Reviews Moderation
  getReviews: () => api.get('/reviews/admin/all'),
  toggleReviewApproval: (id, isApproved) => api.put(`/reviews/admin/${id}/approval`, { is_approved: isApproved }),
  deleteReview: (id) => api.delete(`/reviews/admin/${id}`),

  // Database-triggered Order Notifications
  getNotifications: (limit = 20) => api.get('/admin/notifications', { params: { limit } }),
  markNotificationRead: (id) => api.put(`/admin/notifications/${id}/read`),
  markAllNotificationsRead: () => api.put('/admin/notifications/read-all'),

  // Homepage Hero Banners
  getBanners: () => api.get('/banners', { params: { admin: 'true' } }),
  createBanner: (data) => api.post('/banners', data),
  updateBanner: (id, data) => api.put(`/banners/${id}`, data),
  deleteBanner: (id) => api.delete(`/banners/${id}`),

  // Product Origin Countries
  createCountry: (data) => api.post('/countries', data),
  updateCountry: (id, data) => api.put(`/countries/${id}`, data),
  deleteCountry: (id) => api.delete(`/countries/${id}`),

  // Supplier Purchases (Gestion des Achats)
  getPurchases: (params) => api.get('/admin/purchases', { params }),
  getPurchase: (id) => api.get(`/admin/purchases/${id}`),
  createPurchase: (data) => api.post('/admin/purchases', data),
  deletePurchase: (id) => api.delete(`/admin/purchases/${id}`),

  // SEO Tools
  getSeoSettings: () => api.get('/seo/settings'),
  updateSeoSettings: (data) => api.put('/seo/settings', data),
  getSeoAudit: () => api.get('/seo/audit'),

  // Call Center & Blacklist
  updateOrderCallStatus: (id, call_status) => api.put(`/orders/admin/${id}/call`, { call_status }),
  getBlacklist: (params) => api.get('/admin/blacklist', { params }),
  addToBlacklist: (data) => api.post('/admin/blacklist', data),
  removeFromBlacklist: (id) => api.delete(`/admin/blacklist/${id}`),

  // Suppliers & Purchase Payments
  getSuppliers: (params) => api.get('/admin/suppliers', { params }),
  createSupplier: (data) => api.post('/admin/suppliers', data),
  updateSupplier: (id, data) => api.put(`/admin/suppliers/${id}`, data),
  deleteSupplier: (id) => api.delete(`/admin/suppliers/${id}`),
  updatePurchasePayment: (id, data) => api.put(`/admin/purchases/${id}/payment`, data),

  // Expenses / Charges
  getExpenses: (params) => api.get('/admin/expenses', { params }),
  createExpense: (data) => api.post('/admin/expenses', data),
  deleteExpense: (id) => api.delete(`/admin/expenses/${id}`),

  // Bulk Products CSV
  exportProductsCsv: () => api.get('/products/admin/export-csv', { responseType: 'blob' }),
  importProductsCsv: (data) => api.post('/products/admin/import-csv', data),

  // Admin Account Management
  getMe: () => api.get('/auth/me'),
  updateMyProfile: (data) => api.put('/auth/profile', data),
  getAdminAccounts: () => api.get('/auth/admins'),
  createAdminAccount: (data) => api.post('/auth/admins', data),
  updateAdminAccount: (id, data) => api.put(`/auth/admins/${id}`, data),
  deleteAdminAccount: (id) => api.delete(`/auth/admins/${id}`),
};

export default api;
