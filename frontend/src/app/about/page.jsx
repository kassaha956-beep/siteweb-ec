'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, Shield, Award, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import Reveal from '../../components/Reveal';

export default function AboutPage() {
  const { t } = useLanguage();
  const values = Array.isArray(t('about.values')) ? t('about.values') : [];
  const icons = [Heart, Shield, Award];

  return (
    <div className="py-14 bg-[#FFF9F7]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E9A5BE]">
            {t('about.eyebrow')}
          </span>
          <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#54243F]">
            {t('about.title')}
          </h1>
          <p className="text-sm sm:text-base text-[#6f6877] leading-relaxed">
            {t('about.subtitle')}
          </p>
        </div>

        {/* Feature section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <Reveal variant="left">
            <div className="rounded-3xl overflow-hidden shadow-xl border border-[#F5DCE5] aspect-square group">
              <img
                src="https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80"
                alt="Laboratoire LORA beauty"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
            </div>
          </Reveal>
          <Reveal variant="right" delay={100}>
            <div className="space-y-6 text-xs sm:text-sm text-[#343039] leading-relaxed">
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
                {t('about.craftTitle')}
              </h2>
              <p>{t('about.craftP1')}</p>
              <p>{t('about.craftP2')}</p>
              <div className="pt-2">
                <Link
                  href="/shop"
                  className="btn-shimmer inline-flex items-center gap-2 bg-[#54243F] text-white px-6 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-[#431a32] shadow-md transition-all"
                >
                  <span>{t('about.cta')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Values 3-cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {values.map((val, idx) => {
            const Icon = icons[idx] || Heart;
            return (
              <Reveal key={idx} delay={idx * 90}>
                <div className="bg-white p-6 rounded-3xl border border-[#F5DCE5] card-shadow card-hover space-y-3 text-center h-full">
                  <div className="w-12 h-12 rounded-2xl bg-[#F5DCE5] text-[#54243F] flex items-center justify-center mx-auto">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif font-bold text-base text-[#54243F]">{val.title}</h3>
                  <p className="text-xs text-[#6f6877]">{val.desc}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </div>
  );
}
