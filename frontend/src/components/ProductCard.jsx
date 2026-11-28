'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, Eye, Star, Sparkles, Heart } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useLanguage } from '../context/LanguageContext';
import { resolveImageUrl } from '../services/api';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { t } = useLanguage();
  const currency = t('common.currency');
  const wishlisted = isWishlisted(product.id);

  const price = parseFloat(product.price);
  const discountPrice = product.discount_price ? parseFloat(product.discount_price) : null;
  const isDiscounted = discountPrice !== null && discountPrice > 0 && discountPrice < price;
  const discountPercent = isDiscounted ? Math.round(((price - discountPrice) / price) * 100) : null;

  const imageSrc = resolveImageUrl(
    product.primary_image || (product.images && product.images[0]?.image_url)
  );

  const isOutOfStock = product.stock_quantity <= 0;

  return (
    <div className="group bg-white rounded-3xl overflow-hidden border border-[#F5DCE5] card-shadow card-hover flex flex-col h-full">
      {/* Product Image Box */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#FFF9F7]">
        <Link href={`/product/${product.slug || product.id}`}>
          <img
            src={imageSrc}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
            loading="lazy"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {isDiscounted && (
            <span className="bg-[#E9A5BE] text-[#54243F] font-bold text-[11px] px-2.5 py-1 rounded-full shadow-sm">
              -{discountPercent}%
            </span>
          )}
          {product.is_featured === 1 && (
            <span className="bg-[#54243F] text-[#FFF9F7] font-semibold text-[10px] px-2.5 py-0.5 rounded-full shadow-sm">
              {t('product.featured')}
            </span>
          )}
          {product.suggestion_reason && (
            <span className="bg-white/95 backdrop-blur-sm text-[#54243F] border border-[#E9A5BE] font-semibold text-[10px] px-2.5 py-0.5 rounded-full shadow-sm inline-flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-[#E9A5BE]" />
              {product.suggestion_reason}
            </span>
          )}
        </div>

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product);
          }}
          className={`absolute top-3 right-3 z-10 p-2 rounded-full shadow-sm transition-all ${
            wishlisted
              ? 'bg-[#54243F] text-white'
              : 'bg-white/90 text-[#54243F] hover:bg-[#F5DCE5]'
          }`}
          aria-label={wishlisted ? t('wishlist.remove') : t('wishlist.addToWishlist')}
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>

        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center justify-center z-20">
            <span className="bg-[#54243F] text-white text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-xl shadow-md">
              {t('product.outOfStock')}
            </span>
          </div>
        )}

        {/* Quick View Button on Hover */}
        <Link
          href={`/product/${product.slug || product.id}`}
          className="absolute bottom-3 right-3 p-2 bg-white/90 backdrop-blur-sm text-[#54243F] rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[#54243F] hover:text-white"
          aria-label={t('product.quickView')}
        >
          <Eye className="w-4 h-4" />
        </Link>
      </div>

      {/* Product Info */}
      <div className="p-5 flex flex-col flex-grow justify-between">
        <div>
          {/* Category */}
          {product.category_name && (
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#E9A5BE] mb-1">
              {product.category_name}
            </p>
          )}

          {/* Title */}
          <Link href={`/product/${product.slug || product.id}`}>
            <h3 className="font-serif text-base font-bold text-[#54243F] hover:text-[#431a32] line-clamp-2 transition-colors mb-2">
              {product.name}
            </h3>
          </Link>

          {/* Rating stars */}
          <div className="flex items-center gap-1 mb-3">
            {[...Array(5)].map((_, i) => {
              const ratingVal = Number(product.avg_rating || 0);
              const filled = ratingVal === 0 || i < Math.round(ratingVal);
              return (
                <Star
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    filled ? 'fill-[#E9A5BE] text-[#E9A5BE]' : 'text-gray-300'
                  }`}
                />
              );
            })}
            <span className="text-[11px] text-[#6f6877] ml-1">
              {Number(product.reviews_count) > 0
                ? `${Number(product.avg_rating).toFixed(1)} (${product.reviews_count})`
                : '★ 5.0'}
            </span>
          </div>
        </div>

        <div>
          {/* Price */}
          <div className="flex items-baseline gap-2 mb-4">
            <span className="text-lg font-bold text-[#54243F]">
              {(isDiscounted ? discountPrice : price).toLocaleString()} {currency}
            </span>
            {isDiscounted && (
              <span className="text-xs text-[#6f6877] line-through">
                {price.toLocaleString()} {currency}
              </span>
            )}
          </div>

          {/* Add to Cart CTA */}
          <button
            onClick={() => addToCart(product, 1)}
            disabled={isOutOfStock}
            className={`w-full py-2.5 px-4 rounded-2xl font-semibold text-xs flex items-center justify-center gap-2 transition-all ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-[#54243F] text-white hover:bg-[#431a32] active:scale-[0.98] shadow-sm'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? t('product.outOfStockCta') : t('product.addToCart')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
