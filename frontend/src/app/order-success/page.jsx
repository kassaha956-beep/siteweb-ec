'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Copy, Check, Package, PhoneCall, ArrowRight, Home, MessageCircle } from 'lucide-react';
import SuggestedProductsSection from '../../components/SuggestedProductsSection';
import { useLanguage } from '../../context/LanguageContext';
import { buildWhatsAppUrl, buildOrderWhatsAppMessage } from '../../utils/whatsapp';

function OrderSuccessContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const orderRef = searchParams.get('ref') || 'BYD-2026-COMMANDE';
  const itemsParam = searchParams.get('items') || '';
  const [copied, setCopied] = useState(false);
  const [purchasedIds, setPurchasedIds] = useState([]);
  const [initialSuggestions, setInitialSuggestions] = useState(null);
  const [lastOrder, setLastOrder] = useState(null);

  useEffect(() => {
    let resolvedIds = itemsParam
      .split(',')
      .map((id) => parseInt(id.trim(), 10))
      .filter((id) => Number.isInteger(id) && id > 0);

    if (resolvedIds.length === 0) {
      try {
        const recentRaw = localStorage.getItem('biyodo_recent_purchases');
        if (recentRaw) {
          const parsedRecent = JSON.parse(recentRaw);
          if (Array.isArray(parsedRecent)) {
            resolvedIds = parsedRecent.filter((id) => Number.isInteger(id) && id > 0);
          }
        }
      } catch (e) {
        console.error('Failed to read recent purchases', e);
      }
    }

    setPurchasedIds(resolvedIds);

    try {
      const cached = sessionStorage.getItem('biyodo_last_order_suggestions');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setInitialSuggestions(parsed);
        }
      }
      const orderRaw = sessionStorage.getItem('biyodo_last_order');
      if (orderRaw) {
        setLastOrder(JSON.parse(orderRaw));
      }
    } catch (e) {
      console.error('Failed to read cached suggestions', e);
    }
  }, [itemsParam]);

  const handleCopy = () => {
    navigator.clipboard.writeText(orderRef);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="py-16 bg-[#FFF9F7]">
      <div className="max-w-2xl mx-auto px-4 text-center space-y-8">
        {/* Success Icon */}
        <div className="w-24 h-24 mx-auto rounded-full bg-emerald-50 border-4 border-emerald-100 flex items-center justify-center text-emerald-600 shadow-lg">
          <CheckCircle2 className="w-12 h-12" />
        </div>

        {/* Title */}
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E9A5BE]">
            {t('orderSuccess.eyebrow')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
            {t('orderSuccess.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877] max-w-lg mx-auto leading-relaxed">
            {t('orderSuccess.subtitle')}
          </p>
        </div>

        {/* Order Reference Box */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F5DCE5] card-shadow max-w-md mx-auto space-y-3">
          <span className="text-xs text-[#6f6877] uppercase tracking-wider font-semibold">
            {t('orderSuccess.refLabel')}
          </span>
          <div className="flex items-center justify-center gap-3 bg-[#FFF9F7] p-3.5 rounded-2xl border-2 border-[#E9A5BE]">
            <span className="font-mono text-base sm:text-lg font-bold text-[#54243F] tracking-wider">
              {orderRef}
            </span>
            <button
              onClick={handleCopy}
              className="p-2 text-[#54243F] hover:bg-[#F5DCE5] rounded-xl transition-colors"
              title={t('orderSuccess.copyTitle')}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-[#6f6877]">
            {t('orderSuccess.refNote')}
          </p>
        </div>

        {/* Next Steps Guidance */}
        <div className="bg-[#F5DCE5]/40 rounded-3xl p-6 text-start border border-[#E9A5BE]/40 max-w-lg mx-auto space-y-4">
          <h3 className="font-serif font-bold text-sm text-[#54243F]">
            {t('orderSuccess.nextStepsTitle')}
          </h3>
          <div className="space-y-3 text-xs text-[#343039]">
            <div className="flex items-start gap-3">
              <PhoneCall className="w-4 h-4 text-[#54243F] shrink-0 mt-0.5" />
              <div>
                <strong>{t('orderSuccess.step1Title')}</strong> {t('orderSuccess.step1Desc')}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Package className="w-4 h-4 text-[#54243F] shrink-0 mt-0.5" />
              <div>
                <strong>{t('orderSuccess.step2Title')}</strong> {t('orderSuccess.step2Desc')}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#54243F] shrink-0 mt-0.5" />
              <div>
                <strong>{t('orderSuccess.step3Title')}</strong> {t('orderSuccess.step3Desc')}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 flex-wrap">
          <a
            href={buildWhatsAppUrl(
              buildOrderWhatsAppMessage(lastOrder || { order_reference: orderRef, full_name: 'Client', phone: '-', wilaya: 'Algérie', delivery_type: 'home', total_amount: 0 })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-7 py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t('whatsapp.confirmBtn')}</span>
          </a>
          <Link
            href={`/track?ref=${encodeURIComponent(orderRef)}`}
            className="w-full sm:w-auto bg-[#54243F] hover:bg-[#431a32] text-white px-8 py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all"
          >
            <span>{t('orderSuccess.trackOrder')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto bg-white border border-[#E9A5BE] text-[#54243F] hover:bg-[#F5DCE5] px-8 py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
          >
            <Home className="w-4 h-4" />
            <span>{t('orderSuccess.backHome')}</span>
          </Link>
        </div>
      </div>

      {/* Post-purchase product suggestions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-[#F5DCE5]">
        <SuggestedProductsSection
          productIds={purchasedIds}
          initialProducts={initialSuggestions}
          allowEmptyAnchor={true}
          title={t('orderSuccess.suggestionsTitle')}
          subtitle={t('orderSuccess.suggestionsSubtitle')}
          limit={4}
        />
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-xs text-[#54243F]">Chargement de la confirmation...</div>}>
      <OrderSuccessContent />
    </Suspense>
  );
}
