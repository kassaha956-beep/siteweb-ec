'use client';

import React, { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import ProductCard from './ProductCard';
import Reveal from './Reveal';
import { productService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

/**
 * Displays purchase-based and complementary product recommendations.
 */
export default function SuggestedProductsSection({
  productIds = [],
  excludeIds = [],
  initialProducts = null,
  allowEmptyAnchor = false,
  skipFetch = false,
  title,
  subtitle,
  limit = 4,
  className = '',
}) {
  const { t } = useLanguage();
  const resolvedTitle = title || t('suggested.defaultTitle');
  const resolvedSubtitle = subtitle !== undefined ? subtitle : t('suggested.defaultSubtitle');
  const [suggestions, setSuggestions] = useState(Array.isArray(initialProducts) ? initialProducts : []);
  const [loading, setLoading] = useState(
    !Array.isArray(initialProducts) && (productIds.length > 0 || allowEmptyAnchor)
  );

  const serializedIds = productIds.filter(Boolean).join(',');
  const serializedExcludeIds = excludeIds.filter(Boolean).join(',');

  useEffect(() => {
    if (skipFetch) {
      return;
    }

    if (Array.isArray(initialProducts) && initialProducts.length > 0) {
      setSuggestions(initialProducts);
      setLoading(false);
      return;
    }

    if (!serializedIds && !allowEmptyAnchor) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const params = { limit };
    if (serializedIds) params.productIds = serializedIds;
    if (serializedExcludeIds) params.excludeIds = serializedExcludeIds;

    productService
      .getSuggestions(params)
      .then((res) => {
        if (!cancelled && res.data && Array.isArray(res.data.data)) {
          setSuggestions(res.data.data);
        }
      })
      .catch((err) => {
        console.error('Error loading product suggestions:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [serializedIds, serializedExcludeIds, limit, initialProducts, allowEmptyAnchor, skipFetch]);

  if (!loading && suggestions.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E9A5BE]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('suggested.eyebrow')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            {resolvedTitle}
          </h2>
          {resolvedSubtitle && (
            <p className="text-xs sm:text-sm text-[#6f6877]">{resolvedSubtitle}</p>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[...Array(Math.min(limit, 4))].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl h-80 animate-pulse border border-[#F5DCE5]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {suggestions.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 70}>
                <ProductCard product={item} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
