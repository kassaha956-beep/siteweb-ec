'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { resolveImageUrl } from '../../services/api';

export default function WishlistPage() {
  const { wishlistItems, removeFromWishlist, clearWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { t } = useLanguage();
  const currency = t('common.currency');

  const handleAddAllToCart = () => {
    wishlistItems.forEach((item) => {
      if ((item.stock_quantity ?? 1) > 0) {
        addToCart(item, 1);
      }
    });
  };

  return (
    <div className="py-12 bg-[#FFF9F7] min-h-[70vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E9A5BE]">
              LORA beauty Selection
            </span>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F] mt-1">
              {t('wishlist.title')} ({wishlistItems.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#6f6877] mt-1">{t('wishlist.subtitle')}</p>
          </div>

          {wishlistItems.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAddAllToCart}
                className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-2 shadow-md transition-all"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t('wishlist.addAllToCart')}</span>
              </button>
              <button
                type="button"
                onClick={clearWishlist}
                className="text-xs text-red-500 hover:text-red-700 font-semibold px-3 py-2"
              >
                {t('cart.clearCart')}
              </button>
            </div>
          )}
        </div>

        {wishlistItems.length === 0 ? (
          <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] card-shadow p-12 text-center space-y-5 max-w-xl mx-auto">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#F5DCE5] flex items-center justify-center text-[#54243F]">
              <Heart className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-[#54243F]">
              {t('wishlist.emptyTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6f6877]">{t('wishlist.emptyDesc')}</p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 bg-[#54243F] text-white px-7 py-3 rounded-2xl text-xs font-bold hover:bg-[#431a32]"
            >
              <span>{t('wishlist.browseShop')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlistItems.map((item) => {
              const price = parseFloat(item.price || 0);
              const discountPrice = item.discount_price ? parseFloat(item.discount_price) : null;
              const effectivePrice = discountPrice && discountPrice > 0 && discountPrice < price ? discountPrice : price;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden flex flex-col"
                >
                  <Link href={`/product/${item.slug || item.id}`} className="aspect-square bg-[#FFF9F7] block overflow-hidden">
                    <img
                      src={resolveImageUrl(item.primary_image)}
                      alt={item.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      {item.category_name && (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#E9A5BE]">
                          {item.category_name}
                        </p>
                      )}
                      <Link href={`/product/${item.slug || item.id}`}>
                        <h3 className="font-serif font-bold text-base text-[#54243F] mt-0.5 line-clamp-2">
                          {item.name}
                        </h3>
                      </Link>
                      <p className="text-base font-bold text-[#54243F] mt-2">
                        {effectivePrice.toLocaleString()} {currency}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(item, 1)}
                        className="flex-1 bg-[#54243F] hover:bg-[#431a32] text-white py-2.5 px-4 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t('product.addToCart')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(item.id)}
                        className="p-2.5 rounded-2xl border border-[#F5DCE5] text-gray-400 hover:text-red-500 hover:bg-red-50"
                        aria-label={t('wishlist.remove')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
