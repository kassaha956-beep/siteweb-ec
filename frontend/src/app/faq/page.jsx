'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function FaqPage() {
  const { t } = useLanguage();
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = Array.isArray(t('faq.items')) ? t('faq.items') : [];

  return (
    <div className="py-14 bg-[#FFF9F7]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center space-y-3">
          <HelpCircle className="w-10 h-10 text-[#E9A5BE] mx-auto" />
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
            {t('faq.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877]">
            {t('faq.subtitle')}
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="bg-white rounded-2xl border border-[#F5DCE5] card-shadow card-hover overflow-hidden transition-all animate-fade-up"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full p-5 text-start flex justify-between items-center gap-4 hover:bg-[#FFF9F7] transition-colors"
                >
                  <span className="font-serif font-bold text-sm text-[#54243F]">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#54243F] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 text-xs text-[#343039] leading-relaxed border-t border-[#F5DCE5]/50 pt-3">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
