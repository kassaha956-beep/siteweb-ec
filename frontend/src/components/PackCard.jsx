'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ShoppingBag, Check, Sparkles } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { resolveImageUrl } from '../services/api';
import ProgressiveImage from './ProgressiveImage';

export default function PackCard({ pack }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { t } = useLanguage();
  const [justAdded, setJustAdded] = useState(false);
  const currency = t('common.currency');
  const detailHref = `/product/${pack.slug || pack.id}`;

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    addToCart(pack, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const price = parseFloat(pack.price);
  const discountPrice = pack.discount_price ? parseFloat(pack.discount_price) : null;
  const isDiscounted = discountPrice !== null && discountPrice > 0 && discountPrice < price;
  const discountPercent = isDiscounted ? Math.round(((price - discountPrice) / price) * 100) : null;
  const effectivePrice = isDiscounted ? discountPrice : price;
  const isOutOfStock = pack.stock_quantity <= 0;

  const rawImage = pack.primary_image || (pack.images && pack.images[0]?.image_url);
  const imageSrc = resolveImageUrl(rawImage);

  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      onClick={() => router.push(detailHref)}
      className="group bg-gradient-to-b from-[#FFF9F7] to-white rounded-2xl overflow-hidden border-2 border-[#E9A5BE] hover:border-[#54243F] shadow-sm card-hover transition-colors flex flex-col h-full cursor-pointer touch-manipulation"
    >
      <div className="relative aspect-[4/3] sm:aspect-square w-full overflow-hidden bg-[#F5DCE5]/30">
        <Link href={detailHref} onClick={(e) => e.stopPropagation()} className="block w-full h-full">
          <ProgressiveImage
            src={imageSrc}
            alt={pack.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
          />
        </Link>

        <div className="hidden sm:flex absolute top-2.5 left-2.5 flex-col gap-1.5 z-10">
          <span className="bg-gradient-to-r from-[#54243F] to-[#7a3159] text-[#FFF9F7] ring-1 ring-[#E9A5BE]/80 font-bold text-[10px] uppercase tracking-wider px-3 py-1 rounded-full shadow-md inline-flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#E9A5BE]" />
            <span>Pack{pack.pack_items_count ? ` • ${pack.pack_items_count} produits` : ''}</span>
          </span>
          {isDiscounted && (
            <span className="bg-[#E9A5BE] text-[#54243F] font-extrabold text-[10px] px-2.5 py-0.5 rounded-full shadow-sm w-fit">
              -{discountPercent}%
            </span>
          )}
        </div>

        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/75 backdrop-blur-[1px] flex items-center justify-center z-20">
            <span className="bg-[#54243F] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-xl shadow-md">
              {t('product.outOfStock')}
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1.5">
          <Link href={`/product/${pack.slug || pack.id}`}>
            <h3 className="font-serif text-sm font-bold text-[#54243F] group-hover:text-[#431a32] line-clamp-2 leading-snug">
              {pack.name}
            </h3>
          </Link>

          {pack.pack_items_summary && (
            <p className="text-[10px] text-[#343039] bg-[#F5DCE5]/45 border border-[#F5DCE5] rounded-lg px-2 py-1 line-clamp-2">
              <strong className="text-[#54243F]">Inclut :</strong> {pack.pack_items_summary}
            </p>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-[#F5DCE5]">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-sm sm:text-base font-bold text-[#54243F]">
              {effectivePrice.toLocaleString()} {currency}
            </span>
            {isDiscounted && (
              <span className="text-[11px] text-[#6f6877] line-through">
                {price.toLocaleString()} {currency}
              </span>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className={`btn-shimmer w-full py-2 px-3 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
              justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-[#54243F] hover:bg-[#431a32] text-white disabled:opacity-40'
            }`}
          >
            {justAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            <span>{justAdded ? t('product.added') : t('product.addPack')}</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
