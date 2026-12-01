'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { bannerService, resolveImageUrl } from '../services/api';

const slideMeta = [
  {
    id: 1,
    href: '/shop',
    image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 2,
    href: '/shop?category=visage-serums',
    image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1200&q=85',
  },
  {
    id: 3,
    href: '/shop?category=visage',
    image: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1200&q=85',
  },
];

export default function HeroBanner() {
  const { t } = useLanguage();
  const [current, setCurrent] = useState(0);
  const [remoteBanners, setRemoteBanners] = useState([]);

  useEffect(() => {
    bannerService
      .getBanners()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          setRemoteBanners(res.data.data);
          setCurrent(0);
        }
      })
      .catch(() => {});
  }, []);

  const translatedSlides = t('hero.slides');
  const fallbackSlides = slideMeta.map((meta, idx) => ({
    ...meta,
    ...(Array.isArray(translatedSlides) && translatedSlides[idx] ? translatedSlides[idx] : {}),
  }));

  const slides =
    remoteBanners.length > 0
      ? remoteBanners.map((b) => ({
          id: b.id,
          tag: b.tag,
          title: b.title,
          subtitle: b.subtitle,
          cta: b.cta_text || 'Découvrir',
          highlight: b.highlight,
          href: b.href || '/shop',
          image: resolveImageUrl(b.image_url),
        }))
      : fallbackSlides;

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const nextSlide = () => setCurrent((prev) => (prev + 1) % slides.length);
  const prevSlide = () => setCurrent((prev) => (prev - 1 + slides.length) % slides.length);

  const slide = slides[current % slides.length] || slides[0];

  return (
    <section className="relative overflow-hidden bg-[#FFF9F7] py-4 sm:py-8 md:py-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl sm:rounded-[2.5rem] overflow-hidden bg-gradient-to-b lg:bg-gradient-to-r from-[#F5DCE5] via-[#FFF9F7] to-[#F5DCE5]/60 border border-[#E9A5BE]/40 shadow-xl">
          {/* Ambient floating beauty glow orbs */}
          <motion.div
            animate={{ y: [-12, 12, -12], x: [-6, 6, -6], opacity: [0.35, 0.7, 0.35] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-12 -left-12 w-48 h-48 rounded-full bg-[#E9A5BE]/40 blur-3xl z-0"
          />
          <motion.div
            animate={{ y: [10, -10, 10], opacity: [0.25, 0.55, 0.25] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -bottom-10 left-1/3 w-56 h-56 rounded-full bg-[#54243F]/15 blur-3xl z-0"
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={`slide-${current}`}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.x < -50) nextSlide();
                else if (info.offset.x > 50) prevSlide();
              }}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 items-stretch lg:h-[480px] relative z-10 touch-pan-y cursor-grab active:cursor-grabbing"
            >
              {/* Left Content Column (below image on mobile, left on desktop) */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="order-2 lg:order-1 lg:col-span-7 px-5 pt-4 pb-14 sm:p-10 lg:p-12 z-10 flex flex-col justify-center gap-3 sm:gap-4 lg:gap-5 min-h-0"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 bg-white/85 backdrop-blur-sm border border-[#E9A5BE] text-[#54243F] px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-semibold uppercase tracking-wider shadow-sm">
                    <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#E9A5BE] animate-float-slow" />
                    <span>{slide.tag}</span>
                  </div>
                </div>

                <h1 className="text-xl sm:text-4xl lg:text-[2.75rem] xl:text-5xl font-serif font-bold text-[#54243F] leading-[1.15] tracking-tight line-clamp-3">
                  {slide.title}
                </h1>

                <p className="text-[#343039] text-xs sm:text-base lg:text-lg max-w-xl font-normal leading-relaxed line-clamp-3">
                  {slide.subtitle}
                </p>

                <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-4">
                  <Link
                    href={slide.href}
                    className="btn-shimmer bg-[#54243F] text-white hover:bg-[#431a32] px-5 py-3 sm:px-7 sm:py-3.5 rounded-2xl font-bold text-xs sm:text-sm tracking-wide shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 group whitespace-nowrap"
                  >
                    <span>{slide.cta}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>

                  {slide.highlight && (
                    <div className="text-[11px] sm:text-xs font-medium text-[#54243F] bg-[#E9A5BE]/30 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-[#E9A5BE] text-center sm:text-left sm:whitespace-nowrap">
                      ✨ {slide.highlight}
                    </div>
                  )}
                </div>
              </motion.div>

              {/* Right Image Column (top banner on mobile, right on desktop) */}
              <div className="order-1 lg:order-2 lg:col-span-5 h-[200px] sm:h-[260px] lg:h-full relative overflow-hidden min-h-0">
                <motion.img
                  initial={{ scale: 1.06, opacity: 0.85 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  src={slide.image}
                  alt={slide.title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r rtl:lg:bg-gradient-to-l from-[#FFF9F7]/80 lg:from-[#FFF9F7] via-transparent to-transparent" />
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Slide progress bar */}
          <div className="absolute bottom-0 inset-x-0 h-1 bg-[#F5DCE5]/60 z-20">
            <div key={`bar-${current}`} className="h-full bg-[#54243F] animate-progress-fill" />
          </div>

          {/* Slider controls */}
          <div className="absolute bottom-3 right-4 sm:bottom-5 sm:right-6 rtl:right-auto rtl:left-4 sm:rtl:left-6 flex items-center gap-1.5 sm:gap-2 z-20">
            <button
              onClick={prevSlide}
              className="p-1.5 sm:p-2 rounded-full bg-white/90 text-[#54243F] hover:bg-[#54243F] hover:text-white shadow-md transition-colors"
              aria-label={t('hero.prevSlide')}
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <div className="flex gap-1.5 px-1.5 sm:px-2">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrent(idx)}
                  className={`h-1.5 sm:h-2 rounded-full transition-all ${
                    current === idx ? 'w-5 sm:w-6 bg-[#54243F]' : 'w-1.5 sm:w-2 bg-[#E9A5BE]'
                  }`}
                  aria-label={`${t('hero.goToSlide')} ${idx + 1}`}
                />
              ))}
            </div>
            <button
              onClick={nextSlide}
              className="p-1.5 sm:p-2 rounded-full bg-white/90 text-[#54243F] hover:bg-[#54243F] hover:text-white shadow-md transition-colors"
              aria-label={t('hero.nextSlide')}
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
