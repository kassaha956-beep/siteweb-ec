export default async function sitemap() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

  const staticRoutes = ['', '/shop', '/quiz', '/track'].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/shop' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : route === '/shop' ? 0.9 : 0.6,
  }));

  let productRoutes = [];
  let categoryRoutes = [];

  try {
    const [prodRes, catRes] = await Promise.all([
      fetch(`${apiBase}/products?limit=100`, { next: { revalidate: 3600 } }),
      fetch(`${apiBase}/categories`, { next: { revalidate: 3600 } }),
    ]);

    if (prodRes.ok) {
      const prodJson = await prodRes.json();
      const items = prodJson?.data || [];
      productRoutes = items.map((p) => ({
        url: `${siteUrl}/product/${p.slug || p.id}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      }));
    }

    if (catRes.ok) {
      const catJson = await catRes.json();
      const cats = catJson?.data || [];
      categoryRoutes = cats.map((c) => ({
        url: `${siteUrl}/shop?category=${encodeURIComponent(c.slug)}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      }));
    }
  } catch {
    // Fallback to static routes if backend is unreachable at build time
  }

  return [...staticRoutes, ...categoryRoutes, ...productRoutes];
}
