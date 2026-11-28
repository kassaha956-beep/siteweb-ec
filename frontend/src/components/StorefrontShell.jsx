'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import AnnouncementBar from './AnnouncementBar';
import Navbar from './Navbar';
import Footer from './Footer';
import CartDrawer from './CartDrawer';

/**
 * Renders the public storefront top announcement bar, navbar, cart drawer, and footer
 * only on non-admin routes so /admin/* uses AdminLayout exclusively.
 */
export default function StorefrontShell({ children }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <WishlistProvider>
      <CartProvider>
        <AnnouncementBar />
        <Navbar />
        <CartDrawer />
        <main className="flex-grow">{children}</main>
        <Footer />
      </CartProvider>
    </WishlistProvider>
  );
}
