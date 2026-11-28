'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, Instagram, Facebook, ShieldCheck, Truck, RefreshCw, Heart } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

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
                BIYODO
              </span>
              <p className="text-[11px] tracking-widest text-[#E9A5BE] font-semibold uppercase mt-0.5">
                {t('footer.tagline')}
              </p>
            </Link>
            <p className="text-xs text-[#F5DCE5] leading-relaxed">
              {t('footer.description')}
            </p>
            <div className="flex items-center space-x-3 pt-2">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all" aria-label="Instagram">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#E9A5BE] hover:text-[#54243F] flex items-center justify-center transition-all" aria-label="Facebook">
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
              <li><Link href="/about" className="hover:text-white transition-colors">{t('footer.aboutLink')}</Link></li>
              <li><Link href="/faq" className="hover:text-white transition-colors">{t('footer.faqLink')}</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">{t('footer.contactLink')}</Link></li>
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

          {/* Contact & Wilayas */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold tracking-wider uppercase text-[#E9A5BE]">
              {t('footer.serviceTitle')}
            </h4>
            <div className="space-y-2.5 text-xs text-[#F5DCE5]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#E9A5BE] shrink-0 mt-0.5" />
                <span>{t('footer.address')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#E9A5BE] shrink-0" />
                <span>{t('footer.phoneHours')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#E9A5BE] shrink-0" />
                <span>contact@biyodo.com</span>
              </div>
            </div>
            <div className="pt-2">
              <Link
                href="/track"
                className="inline-block bg-[#E9A5BE] text-[#54243F] font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-white transition-colors"
              >
                {t('footer.trackBtn')}
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom copyright & legal */}
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[#F5DCE5]/70 gap-3">
          <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
          <div className="flex space-x-6">
            <Link href="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link>
            <Link href="/terms" className="hover:text-white transition-colors">{t('footer.terms')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
