'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, Sparkles } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { productService, resolveImageUrl } from '../services/api';

export default function CartDrawer() {
  const {
    isCartOpen,
    setIsCartOpen,
    cartItems,
    addToCart,
    updateQuantity,
    removeFromCart,
    cartSubtotal,
    cartCount,
  } = useCart();
  const { t } = useLanguage();
  const currency = t('common.currency');

  const [suggestions, setSuggestions] = useState([]);
  const serializedIds = cartItems.map((i) => i.id).filter(Boolean).join(',');

  useEffect(() => {
    if (!isCartOpen || !serializedIds) {
      if (!serializedIds) setSuggestions([]);
      return;
    }

    let cancelled = false;
    productService
      .getSuggestions({ productIds: serializedIds, limit: 3 })
      .then((res) => {
        if (!cancelled && res.data && Array.isArray(res.data.data)) {
          setSuggestions(res.data.data);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isCartOpen, serializedIds]);

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 bg-[#343039]/50 backdrop-blur-sm"
            onClick={() => setIsCartOpen(false)}
          />

          <div className="fixed inset-y-0 right-0 w-full max-w-md flex justify-end pointer-events-none">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="pointer-events-auto w-full max-w-md bg-[#FFF9F7] shadow-2xl border-l border-[#F5DCE5] flex flex-col overflow-x-hidden"
            >
              {/* Header */}
              <div className="p-4 sm:p-6 border-b border-[#F5DCE5] flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-2 min-w-0">
                  <ShoppingBag className="w-5 h-5 text-[#54243F] shrink-0" />
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#54243F] truncate">
                    {t('cart.drawerTitle', { count: cartCount })}
                  </h2>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 text-[#343039] hover:bg-[#F5DCE5] rounded-full transition-colors shrink-0"
                  aria-label={t('cart.closeCart')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Cart Items List */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-4">
            {cartItems.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-[#F5DCE5] flex items-center justify-center text-[#54243F]">
                  <ShoppingBag className="w-8 h-8 opacity-60" />
                </div>
                <h3 className="font-serif text-lg font-bold text-[#54243F]">{t('cart.emptyTitle')}</h3>
                <p className="text-xs text-[#6f6877] max-w-xs mx-auto">
                  {t('cart.emptyDesc')}
                </p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="inline-block bg-[#54243F] text-white px-6 py-2.5 rounded-2xl text-xs font-bold hover:bg-[#431a32] transition-colors"
                >
                  {t('cart.exploreShop')}
                </button>
              </div>
            ) : (
              cartItems.map((item) => {
                const key = item.cartKey || `${item.id}`;
                return (
                <div
                  key={key}
                  className={`flex gap-4 p-3 rounded-2xl shadow-sm items-center ${
                    item.is_pack
                      ? 'bg-gradient-to-r from-[#FFF9F7] to-white border-2 border-[#E9A5BE]'
                      : 'bg-white border border-[#F5DCE5]'
                  }`}
                >
                  <img
                    src={resolveImageUrl(item.image_url)}
                    alt={item.name}
                    className="w-16 h-16 object-cover rounded-xl bg-[#FFF9F7]"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif text-xs font-bold text-[#54243F] truncate">
                      {item.name}
                    </h4>
                    {item.is_pack && (
                      <div className="mt-1 space-y-0.5">
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#54243F] to-[#7a3159] text-[#FFF9F7] ring-1 ring-[#E9A5BE]/70 px-2.5 py-0.5 rounded-full shadow-sm">
                          <Sparkles className="w-2.5 h-2.5 text-[#E9A5BE]" />
                          <span>Pack • {item.pack_items?.length || item.pack_items_count || 'Multi'} produits</span>
                        </span>
                        {(item.pack_items?.length > 0 || item.pack_items_summary) && (
                          <p className="text-[10px] text-[#6f6877] line-clamp-2">
                            Inclut : {item.pack_items?.length > 0 ? item.pack_items.map((pi) => pi.name).join(' • ') : item.pack_items_summary}
                          </p>
                        )}
                      </div>
                    )}
                    {item.variant_label && (
                      <p className="text-[10px] font-semibold text-[#E9A5BE]">{item.variant_label}</p>
                    )}
                    <p className="text-xs font-bold text-[#54243F] mt-0.5">
                      {item.price.toLocaleString()} {currency}
                    </p>

                    {/* Quantity Selector */}
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex items-center border border-[#E9A5BE] rounded-lg overflow-hidden bg-[#FFF9F7]">
                        <button
                          onClick={() => updateQuantity(key, item.quantity - 1)}
                          className="px-2 py-0.5 text-[#54243F] hover:bg-[#F5DCE5]"
                          aria-label={t('common.decrease')}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2 text-xs font-bold text-[#54243F]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(key, item.quantity + 1)}
                          className="px-2 py-0.5 text-[#54243F] hover:bg-[#F5DCE5]"
                          aria-label={t('common.increase')}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(key)}
                        className="text-gray-400 hover:text-red-500 p-1"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-[#54243F] whitespace-nowrap">
                      {(item.price * item.quantity).toLocaleString()} {currency}
                    </span>
                  </div>
                </div>
                );
              })
            )}

            {cartItems.length > 0 && suggestions.length > 0 && (
              <div className="pt-4 mt-4 border-t border-[#F5DCE5] space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#54243F]">
                  <Sparkles className="w-3.5 h-3.5 text-[#E9A5BE]" />
                  <span>{t('cart.oftenBoughtTogether')}</span>
                </div>
                <div className="space-y-2">
                  {suggestions.map((item) => {
                    const effectivePrice =
                      item.discount_price && parseFloat(item.discount_price) > 0
                        ? parseFloat(item.discount_price)
                        : parseFloat(item.price);
                    const imgSrc = resolveImageUrl(item.primary_image);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-[#F5DCE5]"
                      >
                        <img
                          src={imgSrc}
                          alt={item.name}
                          className="w-11 h-11 rounded-lg object-cover bg-[#FFF9F7]"
                        />
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/product/${item.slug || item.id}`}
                            onClick={() => setIsCartOpen(false)}
                            className="font-serif text-xs font-bold text-[#54243F] hover:underline block truncate"
                          >
                            {item.name}
                          </Link>
                          {item.suggestion_reason && (
                            <p className="text-[10px] font-semibold text-[#E9A5BE] truncate">
                              {item.suggestion_reason}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-[11px] text-[#6f6877]">
                            <span className="font-semibold text-[#54243F]">
                              {effectivePrice.toLocaleString()} {currency}
                            </span>
                            {item.suggestion_reason && (
                              <span className="truncate text-[#E9A5BE] font-medium">
                                • {item.suggestion_reason}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => addToCart(item, 1)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F5DCE5] hover:bg-[#54243F] text-[#54243F] hover:text-white text-[11px] font-bold transition-colors shrink-0"
                        >
                          {t('cart.addShort')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer Subtotal & Checkout */}
          {cartItems.length > 0 && (
            <div className="p-4 sm:p-6 border-t border-[#F5DCE5] bg-white space-y-3 sm:space-y-4">
              <div className="flex justify-between items-center text-sm gap-2">
                <span className="text-[#6f6877]">{t('cart.subtotal')}</span>
                <span className="font-bold text-base sm:text-lg text-[#54243F] whitespace-nowrap">
                  {cartSubtotal.toLocaleString()} {currency}
                </span>
              </div>
              <p className="text-[11px] text-[#6f6877]">
                {t('cart.shippingNote')}
              </p>

              <div className="space-y-2">
                <Link
                  href="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="btn-shimmer w-full bg-[#54243F] text-white py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#431a32] shadow-md transition-all"
                >
                  <span>{t('cart.checkoutNoAccount')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
