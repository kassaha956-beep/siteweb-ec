'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles, Check, ShoppingBag, RotateCcw, ArrowRight } from 'lucide-react';
import { productService, resolveImageUrl } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';

const QUIZ_OPTIONS = {
  skinType: [
    { id: 'dry', label: 'Peau sèche & déshydratée', keywords: ['hydrat', 'huile', 'argan', 'crème', 'rose', 'nourr'] },
    { id: 'oily', label: 'Peau mixte à grasse', keywords: ['purif', 'nettoy', 'eau', 'matif', 'gel', 'citron'] },
    { id: 'sensitive', label: 'Peau sensible & réactive', keywords: ['doux', 'apais', 'rose', 'aloe', 'camomille'] },
    { id: 'dull', label: 'Teint terne / manque d’éclat', keywords: ['vitamine', 'éclat', 'sérum', 'collagène', 'anti'] },
  ],
  goal: [
    { id: 'glow', label: 'Éclat & Anti-taches', keywords: ['vitamine', 'sérum', 'éclat', 'illumin'] },
    { id: 'hydration', label: 'Hydratation & Nutrition', keywords: ['crème', 'huile', 'argan', 'baume', 'hydrat'] },
    { id: 'repair', label: 'Anti-âge & Régénération', keywords: ['musquée', 'nuit', 'anti', 'élixir', 'fermeté'] },
    { id: 'bodyhair', label: 'Soin Corps & Cheveux', keywords: ['corps', 'cheveux', 'huile', 'mains', 'pieds'] },
  ],
  budget: [
    { id: 'essential', label: 'Essentiel (moins de 3 000 DA / soin)', maxPrice: 3000 },
    { id: 'complete', label: 'Complet (jusqu’à 5 000 DA / soin)', maxPrice: 5000 },
    { id: 'prestige', label: 'Prestige (sans limite)', maxPrice: 999999 },
  ],
};

function scoreProduct(product, skinChoice, goalChoice, budgetChoice) {
  const haystack = `${product.name || ''} ${product.short_description || ''} ${product.description || ''} ${product.category_name || ''}`.toLowerCase();
  let score = 0;

  for (const kw of skinChoice.keywords) {
    if (haystack.includes(kw)) score += 3;
  }
  for (const kw of goalChoice.keywords) {
    if (haystack.includes(kw)) score += 4;
  }

  const effectivePrice = product.discount_price ? parseFloat(product.discount_price) : parseFloat(product.price || 0);
  if (effectivePrice <= budgetChoice.maxPrice) score += 2;
  if (product.is_featured === 1) score += 1;
  if (product.stock_quantity > 0) score += 1;

  return score;
}

export default function BeautyQuizPage() {
  const { t } = useLanguage();
  const { addToCart } = useCart();
  const currency = t('common.currency');

  const [skinId, setSkinId] = useState('dry');
  const [goalId, setGoalId] = useState('glow');
  const [budgetId, setBudgetId] = useState('complete');
  const [catalog, setCatalog] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productService
      .getProducts({ limit: 40, in_stock: 'true' })
      .then((res) => {
        if (res.data?.data) setCatalog(res.data.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleComputeRoutine = () => {
    const skinChoice = QUIZ_OPTIONS.skinType.find((s) => s.id === skinId) || QUIZ_OPTIONS.skinType[0];
    const goalChoice = QUIZ_OPTIONS.goal.find((g) => g.id === goalId) || QUIZ_OPTIONS.goal[0];
    const budgetChoice = QUIZ_OPTIONS.budget.find((b) => b.id === budgetId) || QUIZ_OPTIONS.budget[2];

    const ranked = [...catalog]
      .map((prod) => ({ prod, score: scoreProduct(prod, skinChoice, goalChoice, budgetChoice) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => entry.prod);

    setRecommendations(ranked);
    setShowResult(true);
  };

  const handleAddRoutine = () => {
    recommendations.forEach((prod) => addToCart(prod, 1));
  };

  const routineTotal = recommendations.reduce((sum, prod) => {
    const p = prod.discount_price ? parseFloat(prod.discount_price) : parseFloat(prod.price || 0);
    return sum + p;
  }, 0);

  return (
    <div className="py-12 bg-[#FFF9F7] min-h-[75vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#54243F] bg-[#F5DCE5] px-4 py-1.5 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('quiz.eyebrow')}</span>
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
            {t('quiz.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877] max-w-2xl mx-auto">
            {t('quiz.subtitle')}
          </p>
        </div>

        {!showResult ? (
          <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] card-shadow p-6 sm:p-10 space-y-8">
            {/* Step 1 */}
            <div className="space-y-3">
              <h2 className="font-serif font-bold text-lg text-[#54243F]">1. {t('quiz.step1')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QUIZ_OPTIONS.skinType.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSkinId(opt.id)}
                    className={`p-4 rounded-2xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                      skinId === opt.id
                        ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                        : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {skinId === opt.id && <Check className="w-4 h-4 text-[#E9A5BE]" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2 */}
            <div className="space-y-3">
              <h2 className="font-serif font-bold text-lg text-[#54243F]">2. {t('quiz.step2')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QUIZ_OPTIONS.goal.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGoalId(opt.id)}
                    className={`p-4 rounded-2xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                      goalId === opt.id
                        ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                        : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {goalId === opt.id && <Check className="w-4 h-4 text-[#E9A5BE]" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3 */}
            <div className="space-y-3">
              <h2 className="font-serif font-bold text-lg text-[#54243F]">3. {t('quiz.step3')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {QUIZ_OPTIONS.budget.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBudgetId(opt.id)}
                    className={`p-4 rounded-2xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                      budgetId === opt.id
                        ? 'bg-[#54243F] text-white border-[#54243F] shadow-md'
                        : 'bg-[#FFF9F7] text-[#343039] border-[#F5DCE5] hover:border-[#E9A5BE]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {budgetId === opt.id && <Check className="w-4 h-4 text-[#E9A5BE]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 flex justify-center">
              <button
                type="button"
                disabled={loading || catalog.length === 0}
                onClick={handleComputeRoutine}
                className="bg-[#54243F] hover:bg-[#431a32] text-white px-8 py-4 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-lg transition-all disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-[#E9A5BE]" />
                <span>{t('quiz.viewResult')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#F5DCE5] pb-4">
                <div>
                  <h2 className="text-2xl font-serif font-bold text-[#54243F]">
                    {t('quiz.resultTitle')}
                  </h2>
                  <p className="text-xs text-[#6f6877] mt-0.5">{t('quiz.resultSubtitle')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowResult(false)}
                  className="text-xs font-bold text-[#54243F] hover:text-[#E9A5BE] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('quiz.restart')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {recommendations.map((prod, idx) => {
                  const p = prod.discount_price ? parseFloat(prod.discount_price) : parseFloat(prod.price);
                  return (
                    <div
                      key={prod.id}
                      className="bg-[#FFF9F7] rounded-3xl border border-[#F5DCE5] p-4 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-[#54243F] text-white px-2.5 py-0.5 rounded-full mb-2">
                          Étape {idx + 1}
                        </span>
                        <Link href={`/product/${prod.slug || prod.id}`} className="block aspect-square rounded-2xl overflow-hidden bg-white mb-3">
                          <img
                            src={resolveImageUrl(prod.primary_image)}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <Link href={`/product/${prod.slug || prod.id}`}>
                          <h3 className="font-serif font-bold text-sm text-[#54243F] line-clamp-2">
                            {prod.name}
                          </h3>
                        </Link>
                        <p className="text-xs text-[#6f6877] mt-1 line-clamp-2">
                          {prod.short_description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#F5DCE5]">
                        <span className="font-bold text-sm text-[#54243F]">
                          {p.toLocaleString()} {currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(prod, 1)}
                          className="text-xs font-bold text-white bg-[#54243F] hover:bg-[#431a32] px-3 py-1.5 rounded-xl"
                        >
                          + Panier
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {recommendations.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#F5DCE5]">
                  <p className="text-sm font-bold text-[#54243F]">
                    Total du rituel complet : {routineTotal.toLocaleString()} {currency}
                  </p>
                  <button
                    type="button"
                    onClick={handleAddRoutine}
                    className="w-full sm:w-auto bg-[#54243F] hover:bg-[#431a32] text-white px-7 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t('quiz.addWholeRoutine')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
