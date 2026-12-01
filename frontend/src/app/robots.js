export default function robots() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/shop', '/product/', '/quiz', '/track'],
        disallow: ['/admin', '/admin/', '/cart', '/checkout', '/order-success', '/wishlist'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
