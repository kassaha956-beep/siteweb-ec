'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ShoppingBag, Search, Menu, X, ChevronDown, PackageCheck, Heart, Sparkles } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useLanguage } from '../context/LanguageContext';
import { categoryService } from '../services/api';
import LanguageSwitcher from './LanguageSwitcher';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount, setIsCartOpen } = useCart();
  const { wishlistCount } = useWishlist();
  const { t } = useLanguage();
  const [categories, setCategories] = useState([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isShopDropdownOpen, setIsShopDropdownOpen] = useState(false);

  useEffect(() => {
    categoryService.getCategories()
      .then((res) => {
        if (res.data && res.data.data) {
          setCategories(res.data.data);
        }
      })
      .catch((err) => console.error('Failed to load nav categories', err));
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  };

  const navLinks = [
    { label: t('nav.home'), href: '/' },
    { label: t('nav.shop'), href: '/shop', hasDropdown: true },
    { label: t('nav.quiz'), href: '/quiz', icon: Sparkles },
    { label: t('nav.trackOrder'), href: '/track', icon: PackageCheck },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FFF9F7]/95 backdrop-blur-md border-b border-[#F5DCE5] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Mobile hamburger */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 text-[#54243F] hover:bg-[#F5DCE5]/50 rounded-lg transition-colors"
            aria-label="Menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <span className="font-serif text-2xl md:text-3xl font-bold tracking-widest text-[#54243F] group-hover:text-[#431a32] transition-colors">
              LORA
            </span>
            <span className="hidden sm:inline-block text-[10px] tracking-widest text-[#E9A5BE] font-semibold uppercase mt-1">
              beauty
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium">
            {navLinks.map((link) => {
              if (link.hasDropdown) {
                return (
                  <div
                    key={link.label}
                    className="relative group"
                    onMouseEnter={() => setIsShopDropdownOpen(true)}
                    onMouseLeave={() => setIsShopDropdownOpen(false)}
                  >
                    <Link
                      href={link.href}
                      className={`flex items-center gap-1 py-2 text-[#343039] hover:text-[#54243F] transition-colors ${pathname.startsWith('/shop') ? 'text-[#54243F] font-semibold' : ''
                        }`}
                    >
                      <span>{link.label}</span>
                      <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180" />
                    </Link>

                    {/* Shop Dropdown Menu */}
                    <AnimatePresence>
                      {isShopDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.98 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute top-full left-0 w-72 max-h-[75vh] overflow-y-auto bg-[#FFF9F7] border border-[#F5DCE5] rounded-2xl shadow-xl py-3 z-50"
                        >
                        <Link
                          href="/shop"
                          className="block px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#54243F] hover:bg-[#F5DCE5]/60 transition-colors"
                        >
                          {t('nav.allProductsArrow')}
                        </Link>
                        <div className="border-t border-[#F5DCE5]/50 my-1" />
                        {categories
                          .filter((c) => !c.parent_id)
                          .map((cat) => {
                            const subs = categories.filter((sub) => sub.parent_id === cat.id);
                            return (
                              <div key={cat.id} className="py-0.5">
                                <Link
                                  href={`/shop?category=${cat.slug}`}
                                  className="block px-4 py-1.5 text-sm font-semibold text-[#54243F] hover:bg-[#F5DCE5]/40 transition-colors"
                                >
                                  {cat.name}
                                </Link>
                                {subs.length > 0 && (
                                  <div className="pl-4 border-l border-[#F5DCE5] ml-4 space-y-0.5 mb-1">
                                    {subs.map((sub) => (
                                      <Link
                                        key={sub.id}
                                        href={`/shop?category=${sub.slug}`}
                                        className="block px-3 py-1 text-xs text-[#6f6877] hover:text-[#54243F] hover:bg-[#F5DCE5]/30 rounded-lg transition-colors"
                                      >
                                        {sub.name}
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`py-2 text-[#343039] hover:text-[#54243F] transition-colors flex items-center gap-1.5 ${pathname === link.href ? 'text-[#54243F] font-semibold border-b-2 border-[#54243F]' : ''
                    }`}
                >
                  {link.icon && <link.icon className="w-4 h-4 text-[#E9A5BE]" />}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons (Language + Search + Cart) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-full transition-colors"
              aria-label={t('nav.searchAria')}
            >
              <Search className="w-5 h-5" />
            </button>

            <Link
              href="/wishlist"
              className="relative p-2.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-full transition-colors group"
              aria-label={t('nav.wishlistAria')}
            >
              <Heart className="w-5 h-5 group-hover:scale-105 transition-transform" />
              {wishlistCount > 0 && (
                <motion.span
                  key={`wish-${wishlistCount}`}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                  className="absolute top-1 right-1 bg-[#E9A5BE] text-[#54243F] text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-[#FFF9F7]"
                >
                  {wishlistCount}
                </motion.span>
              )}
            </Link>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsCartOpen(true)}
              className="relative p-2.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-full transition-colors group"
              aria-label={t('nav.cartAria')}
            >
              <ShoppingBag className="w-5 h-5 group-hover:scale-105 transition-transform" />
              {cartCount > 0 && (
                <motion.span
                  key={`cart-${cartCount}`}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                  className="absolute top-1 right-1 bg-[#54243F] text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-[#FFF9F7]"
                >
                  {cartCount}
                </motion.span>
              )}
            </motion.button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden overflow-hidden bg-[#FFF9F7] border-b border-[#F5DCE5] px-4 pt-3 pb-6 space-y-2"
            >
            <div className="pb-3 border-b border-[#F5DCE5]/60">
              <LanguageSwitcher />
            </div>
            {[
              { href: '/', label: t('nav.home'), active: pathname === '/', icon: null },
              { href: '/shop', label: t('nav.shop'), active: pathname.startsWith('/shop'), icon: null },
              { href: '/quiz', label: t('nav.quiz'), active: pathname.startsWith('/quiz'), icon: Sparkles },
              { href: '/track', label: t('nav.trackOrder'), active: pathname.startsWith('/track'), icon: PackageCheck },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.href}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-medium text-[#54243F] hover:bg-[#F5DCE5]/40 active:scale-[0.98] transition-all ${
                      item.active ? 'bg-[#F5DCE5]/50 font-bold' : ''
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4 text-[#E9A5BE]" />}
                    <span>{item.label}</span>
                  </Link>
                </motion.div>
              );
            })}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Search Overlay Modal */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-start justify-center pt-24 px-4">
          <div className="bg-[#FFF9F7] rounded-3xl w-full max-w-2xl p-6 shadow-2xl border border-[#F5DCE5] animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-bold text-[#54243F]">
                {t('nav.searchTitle')}
              </h3>
              <button
                onClick={() => setIsSearchOpen(false)}
                className="p-1 text-[#343039] hover:bg-[#F5DCE5] rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="text"
                autoFocus
                placeholder={t('nav.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl border-2 border-[#E9A5BE] focus:outline-none focus:border-[#54243F] bg-white text-[#343039] text-base"
              />
              <Search className="w-5 h-5 text-[#54243F] absolute left-4 top-4" />
            </form>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="text-[#6f6877] py-1">{t('nav.trending')}</span>
              {(Array.isArray(t('nav.trendingKeywords')) ? t('nav.trendingKeywords') : []).map((kw) => (
                <button
                  key={kw}
                  onClick={() => {
                    router.push(`/shop?search=${encodeURIComponent(kw)}`);
                    setIsSearchOpen(false);
                  }}
                  className="bg-[#F5DCE5] text-[#54243F] px-3 py-1 rounded-full hover:bg-[#E9A5BE] transition-colors"
                >
                  {kw}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
