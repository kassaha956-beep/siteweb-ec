'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, ShoppingBag } from 'lucide-react';
import { CartProvider, useCart } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import AnnouncementBar from './AnnouncementBar';
import Navbar from './Navbar';
import Footer from './Footer';
import CartDrawer from './CartDrawer';

function MobileFloatingControls() {
  const { cartCount, setIsCartOpen } = useCart();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 280);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="md:hidden fixed bottom-4 inset-x-4 z-30 flex items-center justify-between pointer-events-none">
      <AnimatePresence>
        {cartCount > 0 ? (
          <motion.button
            key="mobile-cart-pill"
            initial={{ opacity: 0, y: 24, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.85 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            onClick={() => setIsCartOpen(true)}
            className="pointer-events-auto flex items-center gap-2 bg-[#54243F] text-white px-4 py-2.5 rounded-full shadow-xl border border-[#E9A5BE]/50 text-xs font-bold"
          >
            <ShoppingBag className="w-4 h-4 text-[#E9A5BE]" />
            <span>{cartCount}</span>
          </motion.button>
        ) : (
          <div />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTop && (
          <motion.button
            key="mobile-top-btn"
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.8 }}
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll to top"
            className="pointer-events-auto w-10 h-10 rounded-full bg-white/95 backdrop-blur-md text-[#54243F] border border-[#E9A5BE] shadow-lg flex items-center justify-center"
          >
            <ArrowUp className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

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
        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: 26, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="flex-grow"
          >
            {children}
          </motion.main>
        </AnimatePresence>
        <MobileFloatingControls />
        <Footer />
      </CartProvider>
    </WishlistProvider>
  );
}
