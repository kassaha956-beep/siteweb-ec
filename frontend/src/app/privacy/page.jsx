'use client';

import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

export default function PrivacyPage() {
  const { t } = useLanguage();
  const sections = Array.isArray(t('privacy.sections')) ? t('privacy.sections') : [];

  return (
    <div className="py-14 bg-[#FFF9F7]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 bg-white p-8 sm:p-12 rounded-[2rem] border border-[#F5DCE5] card-shadow space-y-6 text-xs sm:text-sm text-[#343039] leading-relaxed">
        <h1 className="text-3xl font-serif font-bold text-[#54243F]">
          {t('privacy.title')}
        </h1>
        <p className="text-xs text-[#6f6877]">{t('privacy.updated')}</p>

        {sections.map((sec, idx) => (
          <section key={idx} className="space-y-2">
            <h2 className="font-serif font-bold text-base text-[#54243F]">{sec.title}</h2>
            <p>{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
