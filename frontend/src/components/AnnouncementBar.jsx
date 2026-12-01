'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Phone, Mail, Instagram, Facebook, Sparkles, Send } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const TikTokIcon = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.74a4.85 4.85 0 0 1-1.01-.05z" />
  </svg>
);

export default function AnnouncementBar() {
  const { t } = useLanguage();

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="bg-[#54243F] text-[#FFF9F7] text-[11px] sm:text-xs py-2 px-3 sm:px-4 transition-all"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-1.5 md:gap-2">
        <div className="flex items-center justify-center gap-1.5 text-center leading-snug">
          <Sparkles className="w-3.5 h-3.5 text-[#E9A5BE] animate-pulse shrink-0" />
          <span className="font-medium tracking-wide">
            {t('announcement.shippingPrefix')}{' '}
            <strong className="text-[#E9A5BE]">{t('announcement.wilayasCount')}</strong>{' '}
            <span className="opacity-60">|</span> {t('announcement.cod')}
          </span>
        </div>

        {/* Mobile compact contact & social row */}
        <div className="flex md:hidden items-center justify-center gap-3 text-[11px] text-[#F5DCE5] flex-wrap">
          <a href="tel:+213542927599" className="inline-flex items-center gap-1 hover:text-white">
            <Phone className="w-3 h-3 text-[#E9A5BE]" />
            <span>0542 92 75 99</span>
          </a>
          <span className="opacity-40">•</span>
          <a href="tel:+213799241718" className="hover:text-white">
            <span>0799 24 17 18</span>
          </a>
          <span className="opacity-40">•</span>
          <div className="inline-flex items-center gap-2">
            <a
              href="https://www.instagram.com/lora.cosmetique_beauty?utm_source=qr&dmpr=MTN6N201ZnR6cXZ3bA=="
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram 1"
              title="Instagram @lora.cosmetique_beauty"
            >
              <Instagram className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://www.instagram.com/lora.cos_beauty?fqnt=MXE0djQxaWk5aTl5ZQ%3D%3D&utm_source=qr"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram 2"
              title="Instagram @lora.cos_beauty"
            >
              <Instagram className="w-3.5 h-3.5 text-[#E9A5BE]" />
            </a>
            <a
              href="https://www.tiktok.com/@lora.cosmetique_beauty?_r=1&_t=ZS-9Bq2k29lJh6"
              target="_blank"
              rel="noreferrer"
              aria-label="TikTok 1"
              title="TikTok @lora.cosmetique_beauty"
            >
              <TikTokIcon className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://www.tiktok.com/@lora.cosmetique_2?_r=1&_t=ZS-9Bq2sCF7gyP"
              target="_blank"
              rel="noreferrer"
              aria-label="TikTok 2"
              title="TikTok @lora.cosmetique_2"
            >
              <TikTokIcon className="w-3.5 h-3.5 text-[#E9A5BE]" />
            </a>
            <a
              href="https://www.facebook.com/share/1Djwy4reW2/"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              title="Facebook LORA beauty"
            >
              <Facebook className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://t.me/loracosmetique"
              target="_blank"
              rel="noreferrer"
              aria-label="Telegram"
              title="Telegram @loracosmetique"
            >
              <Send className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Desktop contact & social row */}
        <div className="hidden md:flex items-center gap-4 text-[#F5DCE5]">
          <a href="tel:+213542927599" className="flex items-center gap-1.5 hover:text-white transition-colors">
            <Phone className="w-3 h-3 text-[#E9A5BE]" />
            <span>0542 92 75 99</span>
          </a>
          <span className="text-[#E9A5BE] opacity-40">/</span>
          <a href="tel:+213799241718" className="hover:text-white transition-colors">
            <span>0799 24 17 18</span>
          </a>
          <span className="text-[#E9A5BE] opacity-40">|</span>
          <a href="mailto:contact@lora-beauty.com" className="flex items-center gap-1.5 hover:text-white transition-colors">
            <Mail className="w-3 h-3 text-[#E9A5BE]" />
            <span>contact@lora-beauty.com</span>
          </a>
          <span className="text-[#E9A5BE] opacity-40">|</span>
          <div className="flex items-center gap-2.5">
            <a
              href="https://www.instagram.com/lora.cosmetique_beauty?utm_source=qr&dmpr=MTN6N201ZnR6cXZ3bA=="
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="Instagram LORA Beauty 1"
              title="Instagram @lora.cosmetique_beauty"
            >
              <Instagram className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://www.instagram.com/lora.cos_beauty?fqnt=MXE0djQxaWk5aTl5ZQ%3D%3D&utm_source=qr"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="Instagram LORA Beauty 2"
              title="Instagram @lora.cos_beauty"
            >
              <Instagram className="w-3.5 h-3.5 text-[#E9A5BE]" />
            </a>
            <a
              href="https://www.tiktok.com/@lora.cosmetique_beauty?_r=1&_t=ZS-9Bq2k29lJh6"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="TikTok LORA Beauty 1"
              title="TikTok @lora.cosmetique_beauty"
            >
              <TikTokIcon className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://www.tiktok.com/@lora.cosmetique_2?_r=1&_t=ZS-9Bq2sCF7gyP"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="TikTok LORA Beauty 2"
              title="TikTok @lora.cosmetique_2"
            >
              <TikTokIcon className="w-3.5 h-3.5 text-[#E9A5BE]" />
            </a>
            <a
              href="https://www.facebook.com/share/1Djwy4reW2/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="Facebook LORA Beauty"
              title="Facebook LORA beauty"
            >
              <Facebook className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://t.me/loracosmetique"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="Telegram LORA Beauty"
              title="Telegram @loracosmetique"
            >
              <Send className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
