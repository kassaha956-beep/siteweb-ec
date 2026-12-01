'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ShoppingBag, Eye, Sparkles, Check } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { resolveImageUrl } from '../services/api';
import ProgressiveImage from './ProgressiveImage';

export default function ProductCard({ product }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { t } = useLanguage();
  const [justAdded, setJustAdded] = useState(false);
  const currency = t('common.currency');
  const detailHref = `/product/${product.slug || product.id}`;

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    addToCart(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const price = parseFloat(product.price);
  const discountPrice = product.discount_price ? parseFloat(product.discount_price) : null;
  const isDiscounted = discountPrice !== null && discountPrice > 0 && discountPrice < price;
  const discountPercent = isDiscounted ? Math.round(((price - discountPrice) / price) * 100) : null;

  const rawImage = product.primary_image || (product.images && product.images[0]?.image_url);
  const imageSrc = resolveImageUrl(rawImage);

  const isOutOfStock = product.stock_quantity <= 0;

  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      onClick={() => router.push(detailHref)}
      className="group bg-white rounded-2xl overflow-hidden border border-[#F5DCE5] hover:border-[#E9A5BE] shadow-sm card-hover transition-colors flex flex-col h-full cursor-pointer touch-manipulation"
    >
      {/* Product Image Box */}
      <div className="relative aspect-[4/3] sm:aspect-square w-full overflow-hidden bg-[#FFF9F7]">
        <Link href={detailHref} onClick={(e) => e.stopPropagation()} className="block w-full h-full">
          <ProgressiveImage
            src={imageSrc}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
          />
        </Link>

        {/* Badges (hidden on mobile for clean photo-first cards) */}
        <div className="hidden sm:flex absolute top-3 left-3 flex-col gap-1.5 z-10">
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
          className="absolute bottom-3 right-3 p-2 bg-white/90 backdrop-blur-sm text-[#54243F] rounded-full shadow-md opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hover:bg-[#54243F] hover:text-white"
          aria-label={t('product.quickView')}
        >
          <Eye className="w-4 h-4" />
        </Link>
      </div>

      {/* Product Info */}
      <div className="p-3 sm:p-4 flex flex-col flex-grow justify-between gap-2">
        <div>
          {/* Category */}
          {product.category_name && (
            <p className="text-[10px] uppercase tracking-wider font-semibold text-[#E9A5BE] mb-0.5 truncate">
              {product.category_name}
            </p>
          )}

          {/* Title */}
          <Link href={`/product/${product.slug || product.id}`}>
            <h3 className="font-serif text-xs sm:text-sm font-bold text-[#54243F] hover:text-[#431a32] line-clamp-2 transition-colors leading-snug">
              {product.name}
            </h3>
          </Link>
        </div>

        <div>
          {/* Price */}
          <div className="flex items-baseline gap-1.5 mb-2.5 flex-wrap">
            <span className="text-sm sm:text-base font-bold text-[#54243F]">
              {(isDiscounted ? discountPrice : price).toLocaleString()} {currency}
            </span>
            {isDiscounted && (
              <span className="text-[11px] text-[#6f6877] line-through">
                {price.toLocaleString()} {currency}
              </span>
            )}
          </div>

          {/* Add to Cart CTA */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={handleQuickAdd}
            disabled={isOutOfStock}
            className={`btn-shimmer touch-manipulation w-full py-2 px-3 rounded-xl font-semibold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all duration-300 ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : justAdded
                ? 'bg-emerald-600 text-white scale-[0.98] shadow-md'
                : 'bg-[#54243F] text-white hover:bg-[#431a32] hover:shadow-md shadow-sm'
            }`}
          >
            {justAdded ? (
              <Check className="w-3.5 h-3.5 animate-bounce" />
            ) : (
              <ShoppingBag className="w-3.5 h-3.5" />
            )}
            <span>{isOutOfStock ? t('product.outOfStockCta') : t('product.addToCart')}</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
