'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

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
  const translatedSlides = t('hero.slides');
  const slides = slideMeta.map((meta, idx) => ({
    ...meta,
    ...(Array.isArray(translatedSlides) && translatedSlides[idx] ? translatedSlides[idx] : {}),
  }));

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => setCurrent((prev) => (prev + 1) % slides.length);
  const prevSlide = () => setCurrent((prev) => (prev - 1 + slides.length) % slides.length);

  const slide = slides[current];

  return (
    <section className="relative overflow-hidden bg-[#FFF9F7] py-8 md:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-[2.5rem] overflow-hidden bg-gradient-to-r from-[#F5DCE5] via-[#FFF9F7] to-[#F5DCE5]/60 border border-[#E9A5BE]/40 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch h-[650px] sm:h-[630px] lg:h-[480px]">
            {/* Left Content Column */}
            <div key={`content-${current}`} className="lg:col-span-7 px-6 py-7 sm:p-10 lg:p-12 z-10 flex flex-col justify-center gap-4 lg:gap-5 min-h-0 overflow-hidden">
              <div>
                <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm border border-[#E9A5BE] text-[#54243F] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider shadow-sm animate-fade-up">
                  <Sparkles className="w-3.5 h-3.5 text-[#E9A5BE] animate-float-slow" />
                  <span>{slide.tag}</span>
                </div>
              </div>

              <h1
                style={{ animationDelay: '90ms' }}
                className="text-2xl sm:text-4xl lg:text-[2.75rem] xl:text-5xl font-serif font-bold text-[#54243F] leading-[1.15] tracking-tight line-clamp-3 animate-fade-up"
              >
                {slide.title}
              </h1>

              <p
                style={{ animationDelay: '180ms' }}
                className="text-[#343039] text-sm sm:text-base lg:text-lg max-w-xl font-normal leading-relaxed line-clamp-3 animate-fade-up"
              >
                {slide.subtitle}
              </p>

              <div
                style={{ animationDelay: '260ms' }}
                className="pt-1 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 animate-fade-up"
              >
                <Link
                  href={slide.href}
                  className="bg-[#54243F] text-white hover:bg-[#431a32] px-7 py-3.5 rounded-2xl font-bold text-sm tracking-wide shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2 group whitespace-nowrap"
                >
                  <span>{slide.cta}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>

                <div className="text-xs font-medium text-[#54243F] bg-[#E9A5BE]/30 px-3.5 py-2.5 rounded-xl border border-[#E9A5BE] whitespace-nowrap">
                  ✨ {slide.highlight}
                </div>
              </div>
            </div>

            {/* Right Image Column */}
            <div className="lg:col-span-5 h-[230px] sm:h-[260px] lg:h-full relative overflow-hidden min-h-0 mt-auto lg:mt-0">
              <img
                key={`img-${current}`}
                src={slide.image}
                alt={slide.title}
                className="absolute inset-0 w-full h-full object-cover object-center animate-ken-burns"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r rtl:lg:bg-gradient-to-l from-[#FFF9F7]/70 lg:from-[#FFF9F7] via-transparent to-transparent" />
            </div>
          </div>

          {/* Slide progress bar */}
          <div className="absolute bottom-0 inset-x-0 h-1 bg-[#F5DCE5]/60 z-20">
            <div key={`bar-${current}`} className="h-full bg-[#54243F] animate-progress-fill" />
          </div>

          {/* Slider controls */}
          <div className="absolute bottom-5 right-6 rtl:right-auto rtl:left-6 flex items-center gap-2 z-20">
            <button
              onClick={prevSlide}
              className="p-2 rounded-full bg-white/90 text-[#54243F] hover:bg-[#54243F] hover:text-white shadow-md transition-colors"
              aria-label={t('hero.prevSlide')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-1.5 px-2">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrent(idx)}
                  className={`h-2 rounded-full transition-all ${
                    current === idx ? 'w-6 bg-[#54243F]' : 'w-2 bg-[#E9A5BE]'
                  }`}
                  aria-label={`${t('hero.goToSlide')} ${idx + 1}`}
                />
              ))}
            </div>
            <button
              onClick={nextSlide}
              className="p-2 rounded-full bg-white/90 text-[#54243F] hover:bg-[#54243F] hover:text-white shadow-md transition-colors"
              aria-label={t('hero.nextSlide')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
