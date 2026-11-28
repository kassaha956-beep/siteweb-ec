'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n';

export default function LanguageSwitcher({ variant = 'light' }) {
  const { lang, setLang } = useLanguage();

  const baseBg =
    variant === 'dark'
      ? 'bg-white/10 border-white/20 text-[#FFF9F7]'
      : 'bg-[#FFF9F7] border-[#E9A5BE] text-[#54243F]';

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-1 ${baseBg}`}
      role="group"
      aria-label="Language switcher"
    >
      <Globe className="w-3.5 h-3.5 text-[#E9A5BE] mx-1 shrink-0" />
      {SUPPORTED_LANGUAGES.map((item) => {
        const isActive = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            title={item.name}
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all ${
              isActive
                ? variant === 'dark'
                  ? 'bg-[#E9A5BE] text-[#54243F]'
                  : 'bg-[#54243F] text-white'
                : variant === 'dark'
                ? 'text-[#F5DCE5] hover:text-white'
                : 'text-[#54243F]/70 hover:text-[#54243F]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
