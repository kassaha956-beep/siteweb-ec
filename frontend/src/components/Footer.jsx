'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, Instagram, Facebook, Send, ShieldCheck, Truck, RefreshCw, Heart } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const TikTokIcon = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.74a4.85 4.85 0 0 1-1.01-.05z" />
  </svg>
);

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="bg-[#54243F] text-[#FFF9F7] pt-16 pb-12 border-t-4 border-[#E9A5BE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Service badges banner */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-12 border-b border-white/10 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-[#E9A5BE]/20 flex items-center justify-center text-[#E9A5BE]">
              <Truck className="w-6 h-6" />
            </div>
            <h4 className="font-semibold text-sm text-[#FFF9F7]">{t('footer.badges.wilayasTitle')}</h4>
            <p className="text-xs text-[#F5DCE5]">{t('footer.badges.wilayasDesc')}</p>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-[#E9A5BE]/20 flex items-center justify-center text-[#E9A5BE]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h4 className="font-semibold text-sm text-[#FFF9F7]">{t('footer.badges.codTitle')}</h4>
            <p className="text-xs text-[#F5DCE5]">{t('footer.badges.codDesc')}</p>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-[#E9A5BE]/20 flex items-center justify-center text-[#E9A5BE]">
              <Heart className="w-6 h-6" />
            </div>
            <h4 className="font-semibold text-sm text-[#FFF9F7]">{t('footer.badges.ingredientsTitle')}</h4>
            <p className="text-xs text-[#F5DCE5]">{t('footer.badges.ingredientsDesc')}</p>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-[#E9A5BE]/20 flex items-center justify-center text-[#E9A5BE]">
              <RefreshCw className="w-6 h-6" />
            </div>
            <h4 className="font-semibold text-sm text-[#FFF9F7]">{t('footer.badges.supportTitle')}</h4>
            <p className="text-xs text-[#F5DCE5]">{t('footer.badges.supportDesc')}</p>
          </div>
        </div>

        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 py-12">
          {/* Brand Col */}
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <span className="font-serif text-3xl font-bold tracking-widest text-[#FFF9F7]">
                LORA beauty
              </span>
              <p className="text-[11px] tracking-widest text-[#E9A5BE] font-semibold uppercase mt-0.5">
                {t('footer.tagline')}
              </p>
            </Link>
            <p className="text-xs text-[#F5DCE5] leading-relaxed">
              {t('footer.description')}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href="https://www.instagram.com/lora.cosmetique_beauty?utm_source=qr&dmpr=MTN6N201ZnR6cXZ3bA=="
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all"
                aria-label="Instagram 1"
                title="Instagram @lora.cosmetique_beauty"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/lora.cos_beauty?fqnt=MXE0djQxaWk5aTl5ZQ%3D%3D&utm_source=qr"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all"
                aria-label="Instagram 2"
                title="Instagram @lora.cos_beauty"
              >
                <Instagram className="w-4 h-4 text-[#E9A5BE]" />
              </a>
              <a
                href="https://www.tiktok.com/@lora.cosmetique_beauty?_r=1&_t=ZS-9Bq2k29lJh6"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all"
                aria-label="TikTok 1"
                title="TikTok @lora.cosmetique_beauty"
              >
                <TikTokIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.tiktok.com/@lora.cosmetique_2?_r=1&_t=ZS-9Bq2sCF7gyP"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all"
                aria-label="TikTok 2"
                title="TikTok @lora.cosmetique_2"
              >
                <TikTokIcon className="w-4 h-4 text-[#E9A5BE]" />
              </a>
              <a
                href="https://www.facebook.com/share/1Djwy4reW2/"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all"
                aria-label="Facebook"
                title="Facebook LORA beauty"
              >
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold tracking-wider uppercase text-[#E9A5BE]">
              {t('footer.navigation')}
            </h4>
            <ul className="space-y-2 text-xs text-[#F5DCE5]">
              <li><Link href="/" className="hover:text-white transition-colors">{t('nav.home')}</Link></li>
              <li><Link href="/shop" className="hover:text-white transition-colors">{t('nav.allProducts')}</Link></li>
              <li><Link href="/track" className="hover:text-white transition-colors">{t('nav.trackOrder')}</Link></li>
            </ul>
          </div>

          {/* Categories */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold tracking-wider uppercase text-[#E9A5BE]">
              {t('footer.collections')}
            </h4>
            <ul className="space-y-2 text-xs text-[#F5DCE5]">
              <li><Link href="/shop?category=visage" className="hover:text-white transition-colors">{t('footer.colFace')}</Link></li>
              <li><Link href="/shop?category=corps" className="hover:text-white transition-colors">{t('footer.colBody')}</Link></li>
              <li><Link href="/shop?category=cheveux" className="hover:text-white transition-colors">{t('footer.colHair')}</Link></li>
              <li><Link href="/shop?category=mains" className="hover:text-white transition-colors">{t('footer.colHands')}</Link></li>
              <li><Link href="/shop?category=yeux" className="hover:text-white transition-colors">{t('footer.colEyes')}</Link></li>
              <li><Link href="/shop?category=levres" className="hover:text-white transition-colors">{t('footer.colLips')}</Link></li>
            </ul>
          </div>

          {/* Order Tracking & Contact */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold tracking-wider uppercase text-[#E9A5BE]">
              Service Client
            </h4>
            <div className="space-y-1.5 text-xs text-[#F5DCE5]">
              <a href="tel:+213542927599" className="flex items-center gap-2 hover:text-white transition-colors">
                <Phone className="w-3.5 h-3.5 text-[#E9A5BE]" />
                <span>0542 92 75 99</span>
              </a>
              <a href="tel:+213799241718" className="flex items-center gap-2 hover:text-white transition-colors">
                <Phone className="w-3.5 h-3.5 text-[#E9A5BE]" />
                <span>0799 24 17 18</span>
              </a>
              <a href="mailto:contact@lora-beauty.com" className="flex items-center gap-2 hover:text-white transition-colors">
                <Mail className="w-3.5 h-3.5 text-[#E9A5BE]" />
                <span>contact@lora-beauty.com</span>
              </a>
            </div>
            <Link
              href="/track"
              className="inline-block bg-[#E9A5BE] text-[#54243F] font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-white transition-colors mt-1"
            >
              {t('footer.trackBtn')}
            </Link>

            {/* Standalone Wholesale Telegram Card */}
            <div className="mt-3 p-3.5 rounded-2xl bg-white/10 border border-[#E9A5BE]/30 space-y-2">
              <p className="text-[11px] font-semibold text-[#F5DCE5] leading-snug">
                {t('footer.wholesaleNote')}
              </p>
              <a
                href="https://t.me/loracosmetique"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 bg-[#229ED9] hover:bg-[#1b8ec4] text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-colors shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('footer.wholesaleBtn')}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom copyright & legal */}
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[#F5DCE5]/70 gap-3">
          <p>
            <Link
              href="/admin/login"
              className="cursor-default hover:text-inherit focus:outline-none"
              aria-label="Admin"
            >
              ©
            </Link>
            {String(t('footer.copyright', { year: new Date().getFullYear() })).replace(/^©\s*/, ' ')}
          </p>
          <div className="flex space-x-6">
            <Link href="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link>
            <Link href="/terms" className="hover:text-white transition-colors">{t('footer.terms')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
