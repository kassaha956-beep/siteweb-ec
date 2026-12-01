'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  Check,
  ShoppingBag,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Star,
  Sun,
  Moon,
  Clock,
  ShieldCheck,
  Tag,
  Globe,
  Layers,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { productService, categoryService, countryService, resolveImageUrl } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';

const SKIN_TYPE_DEFS = [
  { id: 'dry', keywords: ['hydrat', 'huile', 'argan', 'crème', 'rose', 'nourr', 'hyaluron', 'beurre', 'karité', 'céramide'] },
  { id: 'oily', keywords: ['purif', 'nettoy', 'eau', 'matif', 'gel', 'citron', 'salicyl', 'niacinamide', 'argile', 'tea tree'] },
  { id: 'sensitive', keywords: ['doux', 'apais', 'rose', 'aloe', 'camomille', 'centella', 'panthénol', 'calendula', 'micellaire'] },
  { id: 'dull', keywords: ['vitamine', 'éclat', 'sérum', 'collagène', 'anti', 'rétinol', 'éclairc', 'glycol', 'peptides'] },
  { id: 'normal', keywords: ['éclat', 'hydrat', 'doux', 'quotidien', 'protection', 'soin', 'vitamine'] },
];

const GOAL_DEFS = [
  { id: 'glow', keywords: ['vitamine', 'sérum', 'éclat', 'illumin', 'niacinamide', 'tache', 'c'] },
  { id: 'hydration', keywords: ['crème', 'huile', 'argan', 'baume', 'hydrat', 'hyaluron', 'nourr'] },
  { id: 'anti_aging', keywords: ['musquée', 'nuit', 'anti', 'élixir', 'fermeté', 'collagène', 'rétinol', 'lift'] },
  { id: 'purify', keywords: ['purif', 'nettoy', 'gel', 'acné', 'pores', 'charbon', 'salicyl', 'matif'] },
  { id: 'bodyhair', keywords: ['corps', 'cheveux', 'huile', 'mains', 'pieds', 'shampoing', 'masque', 'kératine'] },
];

const MOMENT_DEFS = [
  { id: 'both', icon: Clock, keywords: ['matin', 'soir', 'jour', 'nuit'] },
  { id: 'morning', icon: Sun, keywords: ['matin', 'jour', 'spf', 'éclat'] },
  { id: 'evening', icon: Moon, keywords: ['soir', 'nuit', 'répar', 'régén'] },
];

const BUDGET_DEFS = [
  { id: 'essential', maxPrice: 3000 },
  { id: 'complete', maxPrice: 5500 },
  { id: 'prestige', maxPrice: 999999 },
];

function scoreProduct(product, { skinChoice, goalChoices, selectedCategoryIds, selectedCountryId, momentChoice, budgetChoice }) {
  const haystack = [
    product.name,
    product.short_description,
    product.description,
    product.key_ingredients,
    product.usage_routine,
    product.category_name,
    product.country_name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  let score = 0;
  const reasons = [];

  let skinHits = 0;
  for (const kw of skinChoice.keywords) {
    if (haystack.includes(kw)) {
      score += 4;
      skinHits++;
    }
  }
  if (skinHits > 0) {
    reasons.push(skinChoice.label);
  }

  for (const goal of goalChoices) {
    let goalHits = 0;
    for (const kw of goal.keywords) {
      if (haystack.includes(kw)) {
        score += 5;
        goalHits++;
      }
    }
    if (goalHits > 0) {
      reasons.push(goal.label);
    }
  }

  if (selectedCategoryIds.length > 0 && selectedCategoryIds.includes(Number(product.category_id))) {
    score += 14;
    if (product.category_name) reasons.push(product.category_name);
  }

  if (selectedCountryId && Number(product.country_id) === Number(selectedCountryId)) {
    score += 7;
    if (product.country_name) reasons.push(product.country_name);
  }

  const routineText = `${product.usage_routine || ''} ${product.description || ''}`.toLowerCase();
  if (momentChoice.keywords.some((kw) => routineText.includes(kw))) {
    score += 4;
  }

  const effectivePrice = product.discount_price ? parseFloat(product.discount_price) : parseFloat(product.price || 0);
  if (effectivePrice <= budgetChoice.maxPrice) {
    score += 5;
  } else {
    score -= 4;
  }

  if (product.key_ingredients) score += 2;
  if (product.is_featured === 1) score += 2;
  if (Number(product.avg_rating || 0) >= 4.5) score += 2;
  if (product.discount_price) score += 1;

  const matchPercent = Math.min(99, Math.max(68, Math.round(68 + score * 1.15)));
  return { prod: product, score, matchPercent, reasons: reasons.slice(0, 3) };
}

export default function BeautyQuizPage() {
  const { t } = useLanguage();
  const { addToCart } = useCart();
  const currency = t('common.currency');

  const skinTypes = useMemo(
    () =>
      SKIN_TYPE_DEFS.map((d) => ({
        ...d,
        label: t(`quiz.skinTypes.${d.id}.label`),
        desc: t(`quiz.skinTypes.${d.id}.desc`),
      })),
    [t]
  );

  const goals = useMemo(
    () =>
      GOAL_DEFS.map((d) => ({
        ...d,
        label: t(`quiz.goals.${d.id}`),
      })),
    [t]
  );

  const moments = useMemo(
    () =>
      MOMENT_DEFS.map((d) => ({
        ...d,
        label: t(`quiz.moments.${d.id}`),
      })),
    [t]
  );

  const budgets = useMemo(
    () =>
      BUDGET_DEFS.map((d) => ({
        ...d,
        label: t(`quiz.budgets.${d.id}.label`),
        desc: t(`quiz.budgets.${d.id}.desc`),
      })),
    [t]
  );

  const ritualRoles = useMemo(() => {
    const r = t('quiz.roles');
    return Array.isArray(r) ? r : [];
  }, [t]);

  const [step, setStep] = useState(1);
  const [skinId, setSkinId] = useState('dry');
  const [goalIds, setGoalIds] = useState(['glow', 'hydration']);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [selectedCountryId, setSelectedCountryId] = useState('');
  const [momentId, setMomentId] = useState('both');
  const [budgetId, setBudgetId] = useState('complete');

  const [catalog, setCatalog] = useState([]);
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showResult, setShowResult] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendedPack, setRecommendedPack] = useState(null);
  const [addedIds, setAddedIds] = useState({});
  const [routineAdded, setRoutineAdded] = useState(false);

  useEffect(() => {
    Promise.all([
      productService.getProducts({ limit: 150, in_stock: 'true' }),
      categoryService.getCategories(),
      countryService.getCountries().catch(() => ({ data: { data: [] } })),
    ])
      .then(([prodRes, catRes, countryRes]) => {
        if (prodRes.data?.data) setCatalog(prodRes.data.data);
        if (catRes.data?.data) setCategories(catRes.data.data);
        if (countryRes.data?.data) setCountries(countryRes.data.data);
      })
      .catch((err) => console.error('Error loading diagnostic data:', err))
      .finally(() => setLoading(false));
  }, []);

  const toggleGoal = (id) => {
    setGoalIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((g) => g !== id) : prev;
      }
      return prev.length < 3 ? [...prev, id] : [...prev.slice(1), id];
    });
  };

  const toggleCategory = (catId) => {
    const numId = Number(catId);
    setSelectedCategoryIds((prev) =>
      prev.includes(numId) ? prev.filter((id) => id !== numId) : [...prev, numId]
    );
  };

  const handleComputeRoutine = () => {
    const skinChoice = skinTypes.find((s) => s.id === skinId) || skinTypes[0];
    const goalChoices = goals.filter((g) => goalIds.includes(g.id));
    const momentChoice = moments.find((m) => m.id === momentId) || moments[0];
    const budgetChoice = budgets.find((b) => b.id === budgetId) || budgets[2];

    const singleProducts = catalog.filter((p) => p.is_pack !== 1);
    const packProducts = catalog.filter((p) => p.is_pack === 1);

    const scoredSingles = singleProducts
      .map((prod) =>
        scoreProduct(prod, {
          skinChoice,
          goalChoices,
          selectedCategoryIds,
          selectedCountryId,
          momentChoice,
          budgetChoice,
        })
      )
      .sort((a, b) => b.score - a.score);

    const picked = [];
    const usedCategoryIds = new Set();
    for (const entry of scoredSingles) {
      if (picked.length >= 4) break;
      const catKey = entry.prod.category_id || entry.prod.id;
      if (!usedCategoryIds.has(catKey)) {
        picked.push(entry);
        usedCategoryIds.add(catKey);
      }
    }
    for (const entry of scoredSingles) {
      if (picked.length >= 4) break;
      if (!picked.some((p) => p.prod.id === entry.prod.id)) {
        picked.push(entry);
      }
    }

    const bestPack =
      packProducts
        .map((prod) =>
          scoreProduct(prod, {
            skinChoice,
            goalChoices,
            selectedCategoryIds,
            selectedCountryId,
            momentChoice,
            budgetChoice,
          })
        )
        .sort((a, b) => b.score - a.score)[0] || null;

    setRecommendations(picked);
    setRecommendedPack(bestPack);
    setAddedIds({});
    setRoutineAdded(false);
    setShowResult(true);
  };

  const handleAddSingle = (prod) => {
    addToCart(prod, 1);
    setAddedIds((prev) => ({ ...prev, [prod.id]: true }));
  };

  const handleAddRoutine = () => {
    recommendations.forEach((entry) => addToCart(entry.prod, 1));
    setRoutineAdded(true);
  };

  const { routineTotal, routineSavings } = useMemo(() => {
    return recommendations.reduce(
      (acc, { prod }) => {
        const orig = parseFloat(prod.price || 0);
        const eff = prod.discount_price ? parseFloat(prod.discount_price) : orig;
        acc.routineTotal += eff;
        if (orig > eff) acc.routineSavings += orig - eff;
        return acc;
      },
      { routineTotal: 0, routineSavings: 0 }
    );
  }, [recommendations]);

  const selectedSkin = skinTypes.find((s) => s.id === skinId);

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9F7] min-h-[80vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#54243F] bg-[#F5DCE5] px-4 py-1.5 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-[#FF2E63]" />
            <span>{t('quiz.eyebrow')}</span>
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
            {t('quiz.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877] max-w-2xl mx-auto">
            {t('quiz.subtitle')}
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] p-16 flex flex-col items-center justify-center text-[#54243F]">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-[#FF2E63]" />
            <p className="text-xs font-semibold">{t('quiz.loading')}</p>
          </div>
        ) : !showResult ? (
          <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] card-shadow p-6 sm:p-10 space-y-8">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#54243F]">
                <span>{t('quiz.stepProgress', { current: step, total: 4 })}</span>
                <span>{t('quiz.completedPct', { pct: Math.round((step / 4) * 100) })}</span>
              </div>
              <div className="w-full h-2 bg-[#F5DCE5]/60 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#54243F] to-[#FF2E63] rounded-full transition-all duration-300"
                  style={{ width: `${(step / 4) * 100}%` }}
                />
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`quiz-step-${step}`}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif font-bold text-xl text-[#54243F]">1. {t('quiz.step1')}</h2>
                  <p className="text-xs text-[#6f6877] mt-1">{t('quiz.step1Desc')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {skinTypes.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSkinId(opt.id)}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                        skinId === opt.id
                          ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                          : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold">{opt.label}</span>
                        {skinId === opt.id && <Check className="w-4 h-4 text-[#E9A5BE] shrink-0" />}
                      </div>
                      <p className={`text-[11px] mt-1 ${skinId === opt.id ? 'text-[#F5DCE5]' : 'text-[#6f6877]'}`}>
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif font-bold text-xl text-[#54243F]">2. {t('quiz.step2')}</h2>
                  <p className="text-xs text-[#6f6877] mt-1">{t('quiz.step2Desc')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {goals.map((opt) => {
                    const active = goalIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleGoal(opt.id)}
                        className={`p-4 rounded-2xl border text-left text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          active
                            ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                            : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                        }`}
                      >
                        <span className="text-sm">{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-[#E9A5BE]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-serif font-bold text-xl text-[#54243F] flex items-center gap-2">
                        <Layers className="w-5 h-5 text-[#FF2E63]" />
                        <span>3. {t('quiz.step3Title')}</span>
                      </h2>
                      <p className="text-xs text-[#6f6877] mt-1">{t('quiz.step3Desc')}</p>
                    </div>
                    {selectedCategoryIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryIds([])}
                        className="text-xs font-bold text-[#FF2E63] hover:underline cursor-pointer"
                      >
                        {t('quiz.clearAll')}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {categories.map((cat) => {
                      const active = selectedCategoryIds.includes(Number(cat.id));
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          className={`p-3.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#54243F] text-white border-[#54243F] shadow-sm'
                              : 'bg-[#FFF9F7] text-[#54243F] border-[#F5DCE5] hover:border-[#E9A5BE]'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          {active && <Check className="w-4 h-4 text-[#E9A5BE] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {countries.length > 0 && (
                  <div className="space-y-2.5 pt-4 border-t border-[#F5DCE5]">
                    <label className="text-xs font-bold text-[#54243F] flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-[#FF2E63]" />
                      {t('quiz.originLabel')}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCountryId('')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          selectedCountryId === ''
                            ? 'bg-[#54243F] text-white border-[#54243F]'
                            : 'bg-white text-[#54243F] border-[#F5DCE5]'
                        }`}
                      >
                        {t('quiz.allOrigins')}
                      </button>
                      {countries.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCountryId(String(c.id))}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                            String(selectedCountryId) === String(c.id)
                              ? 'bg-[#54243F] text-white border-[#54243F]'
                              : 'bg-white text-[#54243F] border-[#F5DCE5]'
                          }`}
                        >
                          {c.flag_emoji ? `${c.flag_emoji} ` : ''}{c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h2 className="font-serif font-bold text-xl text-[#54243F]">4. {t('quiz.step4Title')}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {moments.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMomentId(m.id)}
                          className={`p-4 rounded-2xl border text-left text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                            momentId === m.id
                              ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                              : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${momentId === m.id ? 'text-[#E9A5BE]' : 'text-[#54243F]'}`} />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#F5DCE5]">
                  <p className="text-xs font-bold text-[#54243F]">{t('quiz.budgetLabel')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {budgets.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBudgetId(b.id)}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                          budgetId === b.id
                            ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                            : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold">{b.label}</span>
                          {budgetId === b.id && <Check className="w-4 h-4 text-[#E9A5BE]" />}
                        </div>
                        <p className={`text-[11px] mt-1 ${budgetId === b.id ? 'text-[#F5DCE5]' : 'text-[#6f6877]'}`}>
                          {b.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

              </motion.div>
            </AnimatePresence>

            <div className="pt-4 border-t border-[#F5DCE5] flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="px-5 py-3 rounded-2xl border border-[#E9A5BE] text-[#54243F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FFF9F7] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t('quiz.prevBtn')}
                </button>
              ) : (
                <div />
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="bg-[#54243F] hover:bg-[#431a32] text-white px-7 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <span>{t('quiz.nextBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={catalog.length === 0}
                  onClick={handleComputeRoutine}
                  className="bg-gradient-to-r from-[#54243F] to-[#FF2E63] hover:opacity-95 text-white px-8 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t('quiz.viewResult')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-[#54243F] via-[#431a32] to-[#54243F] text-white rounded-[2rem] p-6 sm:p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E9A5BE]">
                  <ShieldCheck className="w-4 h-4" />
                  {t('quiz.resultEyebrow')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold">{t('quiz.resultTitle')}</h2>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                  <span className="px-3 py-1 rounded-full bg-white/15 font-semibold">
                    {selectedSkin?.label}
                  </span>
                  {goals.filter((g) => goalIds.includes(g.id)).map((g) => (
                    <span key={g.id} className="px-3 py-1 rounded-full bg-[#FF2E63]/30 border border-[#FF2E63]/50 font-semibold">
                      {g.label}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowResult(false);
                  setStep(1);
                }}
                className="self-start md:self-center px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('quiz.restart')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recommendations.map(({ prod, matchPercent, reasons }, idx) => {
                const origPrice = parseFloat(prod.price || 0);
                const effPrice = prod.discount_price ? parseFloat(prod.discount_price) : origPrice;
                const discountPct =
                  prod.discount_price && origPrice > effPrice
                    ? Math.round(((origPrice - effPrice) / origPrice) * 100)
                    : 0;
                const ingredients = prod.key_ingredients
                  ? prod.key_ingredients.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 3)
                  : [];

                return (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-[#54243F] text-white px-3 py-1 rounded-full">
                          {ritualRoles[idx] || `#${idx + 1}`}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                          {t('quiz.compatiblePct', { pct: matchPercent })}
                        </span>
                      </div>

                      <div className="flex gap-4">
                        <Link
                          href={`/product/${prod.slug || prod.id}`}
                          className="w-28 h-28 rounded-2xl overflow-hidden bg-[#FFF9F7] border border-[#F5DCE5] shrink-0 relative"
                        >
                          <img
                            src={resolveImageUrl(prod.primary_image)}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                          />
                          {discountPct > 0 && (
                            <span className="hidden sm:inline-block absolute top-1.5 left-1.5 bg-[#FF2E63] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                              -{discountPct}%
                            </span>
                          )}
                        </Link>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#6f6877]">
                            {prod.category_name && (
                              <span className="px-2 py-0.5 rounded-md bg-[#FFF9F7] border border-[#F5DCE5] text-[#54243F]">
                                {prod.category_name}
                              </span>
                            )}
                            {prod.country_name && <span>{prod.country_name}</span>}
                            {Number(prod.avg_rating || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {prod.avg_rating}
                              </span>
                            )}
                          </div>
                          <Link href={`/product/${prod.slug || prod.id}`}>
                            <h3 className="font-serif font-bold text-base text-[#54243F] hover:text-[#FF2E63] line-clamp-2">
                              {prod.name}
                            </h3>
                          </Link>
                          <p className="text-xs text-[#6f6877] line-clamp-2">
                            {prod.short_description || prod.description}
                          </p>
                        </div>
                      </div>

                      {reasons.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {reasons.map((r, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-semibold text-[#54243F] bg-[#FCE8EF]/60 px-2 py-0.5 rounded-md"
                            >
                              ✓ {r}
                            </span>
                          ))}
                        </div>
                      )}

                      {ingredients.length > 0 && (
                        <div className="text-[11px] text-[#6f6877]">
                          <span className="font-bold text-[#54243F]">{t('quiz.activesLabel')} </span>
                          {ingredients.join(' · ')}
                        </div>
                      )}

                      {prod.usage_routine && (
                        <p className="text-[11px] bg-[#FFF9F7] border border-[#F5DCE5] rounded-xl p-2.5 text-[#343039] line-clamp-2">
                          <strong className="text-[#54243F]">{t('quiz.tipLabel')} </strong>
                          {prod.usage_routine.split(/\r?\n/)[0]}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#F5DCE5]">
                      <div>
                        <span className="font-bold text-base text-[#54243F]">
                          {effPrice.toLocaleString()} {currency}
                        </span>
                        {discountPct > 0 && (
                          <span className="ml-2 text-xs text-gray-400 line-through">
                            {origPrice.toLocaleString()} {currency}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddSingle(prod)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          addedIds[prod.id]
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#54243F] hover:bg-[#431a32] text-white'
                        }`}
                      >
                        {addedIds[prod.id] ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('quiz.addedSingle')}</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{t('quiz.addSingle')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {recommendedPack && (
              <div className="bg-gradient-to-r from-[#FCE8EF]/70 via-white to-[#FCE8EF]/70 rounded-3xl border border-[#E9A5BE] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={resolveImageUrl(recommendedPack.prod.primary_image)}
                    alt={recommendedPack.prod.name}
                    className="w-20 h-20 rounded-2xl object-cover border border-[#F5DCE5] shrink-0"
                  />
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[#FF2E63] text-white px-2.5 py-0.5 rounded-full">
                      <Tag className="w-3 h-3" />
                      {t('quiz.packBadge', { pct: recommendedPack.matchPercent })}
                    </span>
                    <Link href={`/product/${recommendedPack.prod.slug || recommendedPack.prod.id}`}>
                      <h3 className="font-serif font-bold text-base text-[#54243F] mt-1 hover:underline">
                        {recommendedPack.prod.name}
                      </h3>
                    </Link>
                    <p className="text-xs text-[#6f6877] line-clamp-1">
                      {recommendedPack.prod.short_description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-base text-[#54243F]">
                    {parseFloat(recommendedPack.prod.discount_price || recommendedPack.prod.price || 0).toLocaleString()} {currency}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddSingle(recommendedPack.prod)}
                    className="px-4 py-2.5 rounded-xl bg-[#54243F] hover:bg-[#431a32] text-white text-xs font-bold cursor-pointer"
                  >
                    {addedIds[recommendedPack.prod.id] ? `${t('quiz.addedSingle')} ✓` : t('quiz.choosePack')}
                  </button>
                </div>
              </div>
            )}

            {recommendations.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-sm sm:text-base font-bold text-[#54243F]">
                    {t('quiz.totalLabel', { count: recommendations.length })} {routineTotal.toLocaleString()} {currency}
                  </p>
                  {routineSavings > 0 && (
                    <p className="text-xs font-semibold text-emerald-700">
                      {t('quiz.savingsText', { amount: `${routineSavings.toLocaleString()} ${currency}` })}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                  {routineAdded && (
                    <Link
                      href="/cart"
                      className="px-5 py-3.5 rounded-2xl border border-[#54243F] text-[#54243F] text-xs font-bold uppercase tracking-wider hover:bg-[#FFF9F7]"
                    >
                      {t('quiz.viewCart')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleAddRoutine}
                    className="flex-1 sm:flex-none bg-[#FF2E63] hover:bg-[#e02454] text-white px-7 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{routineAdded ? t('quiz.routineAdded') : t('quiz.addWholeRoutine')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
