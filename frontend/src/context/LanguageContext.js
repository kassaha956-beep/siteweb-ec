'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { translations } from '../i18n';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'biyodo_lang';
const VALID_LANGS = ['fr', 'en', 'ar'];

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState('fr');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && VALID_LANGS.includes(saved)) {
        setLangState(saved);
      }
    } catch (e) {}
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
  }, [lang]);

  const setLang = useCallback((nextLang) => {
    if (!VALID_LANGS.includes(nextLang)) return;
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch (e) {}
  }, []);

  const t = useCallback(
    (key, vars = {}) => {
      const dict = translations[lang] || translations.fr;
      let val = getNestedValue(dict, key);
      if (val === undefined) {
        val = getNestedValue(translations.fr, key);
      }
      if (val === undefined) return key;
      if (typeof val === 'string' && vars && typeof vars === 'object') {
        return val.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
      }
      return val;
    },
    [lang]
  );

  const isRTL = lang === 'ar';

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
