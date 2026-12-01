'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { resolveImageUrl } from '../services/api';

export default function CategoryList({ categories = [] }) {
  const { t } = useLanguage();
  const scrollRef = useRef(null);
  const mainCategories = (categories || []).filter((c) => !c.parent_id);
  if (mainCategories.length === 0) return null;

  const scrollByAmount = (direction) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: direction * 260, behavior: 'smooth' });
  };

  return (
    <section className="py-8 sm:py-10 bg-[#FFF9F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E9A5BE]">
              {t('categories.eyebrow')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F] mt-1">
              {t('categories.title')}
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold uppercase tracking-wider text-[#54243F] hover:text-[#E9A5BE] flex items-center gap-1 group transition-colors"
          >
            <span>{t('categories.viewAll')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="relative group/row">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            className="hidden md:flex items-center justify-center absolute -left-3 top-10 z-10 w-8 h-8 rounded-full bg-white/90 border border-[#F5DCE5] text-[#54243F] shadow-sm opacity-0 group-hover/row:opacity-100 hover:bg-[#54243F] hover:text-white transition-all"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={scrollRef}
            className="flex items-start justify-start xl:justify-between gap-5 sm:gap-6 overflow-x-auto pb-2 scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            {mainCategories.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 24, scale: 0.85 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ type: 'spring', stiffness: 260, damping: 18, delay: idx * 0.05 }}
                whileHover={{ y: -8, scale: 1.06 }}
                className="shrink-0 w-24 sm:w-28"
              >
                <Link
                  href={`/shop?category=${cat.slug}`}
                  className="group flex flex-col items-center text-center"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-[#F5DCE5] group-hover:border-[#54243F] shadow-sm group-hover:shadow-lg bg-[#F5DCE5] relative transition-all duration-300">
                    <img
                      src={resolveImageUrl(cat.image_url, '/images/categories/visage.png')}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                  <h3 className="mt-2.5 font-serif text-xs sm:text-sm font-bold text-[#54243F] group-hover:text-[#FF2E63] transition-colors line-clamp-1">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] text-[#6f6877] mt-0.5">
                    {cat.products_count !== undefined
                      ? t('categories.soinsCount', { count: cat.products_count })
                      : t('categories.discover')}
                  </p>
                </Link>
              </motion.div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            className="hidden md:flex items-center justify-center absolute -right-3 top-10 z-10 w-8 h-8 rounded-full bg-white/90 border border-[#F5DCE5] text-[#54243F] shadow-sm opacity-0 group-hover/row:opacity-100 hover:bg-[#54243F] hover:text-white transition-all"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
