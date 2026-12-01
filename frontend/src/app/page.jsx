'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, ShieldCheck, Heart, Award, CheckCircle2 } from 'lucide-react';
import HeroBanner from '../components/HeroBanner';
import CategoryList from '../components/CategoryList';
import ProductCard from '../components/ProductCard';
import PackCard from '../components/PackCard';
import SuggestedProductsSection from '../components/SuggestedProductsSection';
import Reveal from '../components/Reveal';
import AnimatedText from '../components/AnimatedText';
import { productService, categoryService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function HomePage() {
  const { t } = useLanguage();
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [packs, setPacks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [recentPurchasedIds, setRecentPurchasedIds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('biyodo_recent_purchases');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecentPurchasedIds(parsed);
        }
      }
    } catch (e) {
      console.error('Error reading recent purchases', e);
    }

    Promise.all([
      productService.getFeatured(8),
      productService.getProducts({ is_pack: 'true', limit: 8 }),
      categoryService.getCategories(),
    ])
      .then(([prodRes, packRes, catRes]) => {
        if (prodRes.data && prodRes.data.data) {
          setFeaturedProducts(prodRes.data.data);
        }
        if (packRes.data && packRes.data.data) {
          setPacks(packRes.data.data);
        }
        if (catRes.data && catRes.data.data) {
          setCategories(catRes.data.data);
        }
      })
      .catch((err) => console.error('Error fetching homepage data', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* 1. Hero Banner Slider */}
      <HeroBanner />

      {/* 2. Shop by Category */}
      <CategoryList categories={categories} />

      

      {/* 3. Popular / Featured Products Section (Products First) */}
      <section className="py-14 bg-white border-y border-[#F5DCE5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#E9A5BE]">
                {t('home.featuredEyebrow')}
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
                <AnimatedText text={t('home.featuredTitle')} />
              </h2>
              <p className="text-xs sm:text-sm text-[#6f6877]">
                {t('home.featuredSubtitle')}
              </p>
            </div>
          </Reveal>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-[#FFF9F7] rounded-3xl h-80 animate-pulse border border-[#F5DCE5]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {featuredProducts.map((product, idx) => (
                <Reveal key={product.id} delay={idx * 70}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          )}

          <div className="text-center mt-12">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 bg-[#54243F] text-white hover:bg-[#431a32] px-8 py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-all group"
            >
              <span>{t('home.discoverAll')}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Dedicated Packs & Coffrets Section */}
      {packs.length > 0 && (
        <section className="py-14 bg-gradient-to-r from-[#54243F]/[0.04] via-[#F5DCE5]/35 to-[#54243F]/[0.04] border-b border-[#F5DCE5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-[#54243F] text-[#E9A5BE] px-4 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('home.packsBadge')}</span>
                </span>
                <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
                  <AnimatedText text={t('home.packsTitle')} />
                </h2>
                <p className="text-xs sm:text-sm text-[#6f6877]">
                  {t('home.packsSubtitle')}
                </p>
              </div>
            </Reveal>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {packs.map((pack, idx) => (
                <Reveal key={pack.id} delay={idx * 70}>
                  <PackCard pack={pack} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

{/* Personalized suggestions after previous purchases (deduplicated from featured & packs) */}
      <section className="py-14 bg-[#FFF9F7] border-t border-[#F5DCE5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SuggestedProductsSection
            productIds={recentPurchasedIds}
            excludeIds={[
              ...featuredProducts.map((p) => p.id),
              ...packs.map((p) => p.id),
            ]}
            allowEmptyAnchor={true}
            skipFetch={loading}
            title={t('home.recentTitle')}
            subtitle={t('home.recentSubtitle')}
            limit={4}
          />
        </div>
      </section>
      {/* 4. Brand Story & Commitment Banner */}
      <section className="py-16 bg-[#FFF9F7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="bg-[#F5DCE5]/50 border border-[#E9A5BE]/40 rounded-[2.5rem] p-8 md:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <span className="text-xs font-bold uppercase tracking-widest text-[#54243F] bg-[#E9A5BE]/40 px-3 py-1 rounded-full">
                  {t('home.commitmentBadge')}
                </span>
                <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F] leading-tight">
                  <AnimatedText text={t('home.commitmentTitle')} />
                </h2>
                <p className="text-sm text-[#343039] leading-relaxed">
                  {t('home.commitmentBody')}
                </p>

                <div className="space-y-3 pt-2">
                  {(Array.isArray(t('home.commitmentPoints')) ? t('home.commitmentPoints') : []).map((item, index) => (
                    <Reveal key={index} delay={index * 80} variant="left">
                      <div className="flex items-center gap-2.5 text-xs text-[#343039] font-medium">
                        <CheckCircle2 className="w-4 h-4 text-[#54243F] shrink-0" />
                        <span>{item}</span>
                      </div>
                    </Reveal>
                  ))}
                </div>

                <div className="pt-4">
                  <Link
                    href="/about"
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#54243F] hover:text-[#E9A5BE] transition-colors"
                  >
                    <span>{t('home.learnMoreAbout')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 relative">
                <div className="relative rounded-3xl overflow-hidden shadow-xl aspect-[4/3] group">
                  <img
                    src="https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80"
                    alt="Rituel Beauté LORA beauty"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 5. Customer VIP Announcement */}
      <section className="py-14 bg-[#54243F] text-white">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <Sparkles className="w-8 h-8 text-[#E9A5BE] mx-auto animate-bounce" />
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#FFF9F7]">
            <AnimatedText text={t('home.vipTitle')} />
          </h2>
          <p className="text-xs sm:text-sm text-[#F5DCE5] max-w-xl mx-auto leading-relaxed">
            {t('home.vipBody')}
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="inline-block bg-[#E9A5BE] text-[#54243F] font-bold text-xs uppercase tracking-wider px-8 py-3.5 rounded-2xl hover:bg-white shadow-lg transition-all"
            >
              {t('home.orderNow')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
