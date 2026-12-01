'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Truck, ArrowLeft, CheckCircle2, AlertCircle, ShoppingBag, Lock } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { wilayaService, orderService, resolveImageUrl } from '../../services/api';

export default function CheckoutPage() {
  const { t, lang } = useLanguage();
  const currency = t('common.currency');
  const router = useRouter();
  const { cartItems, isLoaded, cartSubtotal, appliedCoupon, couponDiscount, clearCart } = useCart();
  const orderCompletedRef = useRef(false);

  const [wilayas, setWilayas] = useState([]);
  const [loadingWilayas, setLoadingWilayas] = useState(true);
  const [communes, setCommunes] = useState([]);
  const [loadingCommunes, setLoadingCommunes] = useState(false);

  // Form Fields
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    wilayaId: '',
    deliveryType: 'home',
    commune: '',
    address: '',
    orderNotes: '',
  });

  const [selectedWilaya, setSelectedWilaya] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const formStartedAtRef = useRef(Date.now());

  // Load active wilayas (restore cart delivery preference if available)
  useEffect(() => {
    let savedPref = null;
    try {
      const raw = localStorage.getItem('biyodo_delivery_pref');
      if (raw) savedPref = JSON.parse(raw);
    } catch {}

    wilayaService.getWilayas()
      .then((res) => {
        if (res.data && res.data.data) {
          setWilayas(res.data.data);
          const preferred = savedPref?.wilayaId
            ? res.data.data.find((w) => String(w.id) === String(savedPref.wilayaId))
            : null;
          const defaultW = preferred || res.data.data.find((w) => w.code === '16') || res.data.data[0];
          if (defaultW) {
            setFormData((prev) => ({
              ...prev,
              fullName: savedPref?.fullName || prev.fullName,
              phone: savedPref?.phone || prev.phone,
              wilayaId: defaultW.id.toString(),
              commune: savedPref?.commune || prev.commune,
              deliveryType: savedPref?.deliveryType === 'stop_desk' ? 'stop_desk' : prev.deliveryType,
              orderNotes: savedPref?.orderNotes || prev.orderNotes,
            }));
            setSelectedWilaya(defaultW);
          }
        }
      })
      .catch((err) => console.error('Error loading wilayas', err))
      .finally(() => setLoadingWilayas(false));
  }, []);

  // Redirect if cart is empty (only after cart loads and not after completing an order)
  useEffect(() => {
    if (isLoaded && cartItems.length === 0 && !orderCompletedRef.current) {
      router.push('/cart');
    }
  }, [isLoaded, cartItems, router]);

  // Load baladiyas (communes) whenever wilaya changes
  useEffect(() => {
    if (!formData.wilayaId) {
      setCommunes([]);
      return;
    }
    setLoadingCommunes(true);
    wilayaService
      .getCommunes(formData.wilayaId)
      .then((res) => {
        const list = res.data?.data || [];
        setCommunes(list);
      })
      .catch(() => setCommunes([]))
      .finally(() => setLoadingCommunes(false));
  }, [formData.wilayaId]);

  const handleWilayaChange = (e) => {
    const wId = parseInt(e.target.value, 10);
    setFormData((prev) => ({ ...prev, wilayaId: e.target.value, commune: '' }));
    const found = wilayas.find((w) => w.id === wId);
    setSelectedWilaya(found || null);
  };

  const deliveryFee = selectedWilaya
    ? parseFloat(
        formData.deliveryType === 'stop_desk'
          ? (selectedWilaya.stop_desk_fee ?? selectedWilaya.delivery_fee)
          : selectedWilaya.delivery_fee
      )
    : 0;
  const finalTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryFee);

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Validation
    if (!formData.fullName.trim()) {
      setErrorMessage(t('checkout.errName'));
      return;
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 9) {
      setErrorMessage(t('checkout.errPhone'));
      return;
    }
    if (!formData.wilayaId) {
      setErrorMessage(t('checkout.errWilaya'));
      return;
    }
    if (!formData.commune.trim()) {
      setErrorMessage(t('checkout.errCommune'));
      return;
    }
    if (!formData.address.trim()) {
      setErrorMessage(t('checkout.errAddress'));
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        full_name: formData.fullName.trim(),
        phone: formData.phone.trim(),
        wilaya_id: parseInt(formData.wilayaId, 10),
        delivery_type: formData.deliveryType,
        commune: formData.commune.trim(),
        address: formData.address.trim(),
        order_notes: formData.orderNotes.trim() || null,
        coupon_code: appliedCoupon ? appliedCoupon.code : null,
        website: honeypot,
        form_started_at: formStartedAtRef.current,
        items: cartItems.map((item) => ({
          product_id: item.id,
          variant_id: item.variant_id || null,
          quantity: item.quantity,
        })),
      };

      const res = await orderService.createOrder(payload);

      if (res.data && res.data.success) {
        orderCompletedRef.current = true;
        const orderRef = res.data.order.order_reference;
        const purchasedIds = cartItems.map((item) => item.id);
        try {
          const existingRaw = localStorage.getItem('biyodo_recent_purchases');
          const existingIds = existingRaw ? JSON.parse(existingRaw) : [];
          const merged = Array.from(new Set([...purchasedIds, ...(Array.isArray(existingIds) ? existingIds : [])])).slice(0, 10);
          localStorage.setItem('biyodo_recent_purchases', JSON.stringify(merged));
          sessionStorage.setItem(
            'biyodo_last_order_suggestions',
            JSON.stringify(res.data.suggestions || [])
          );
          sessionStorage.setItem('biyodo_last_order', JSON.stringify(res.data.order));
        } catch (storageErr) {
          console.error('Could not persist purchase suggestion state:', storageErr);
        }
        clearCart();
        router.push(`/order-success?ref=${encodeURIComponent(orderRef)}&items=${purchasedIds.join(',')}`);
      }
    } catch (err) {
      console.error('Order creation failed:', err);
      const msg = err.response?.data?.message || t('checkout.errGeneric');
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (cartItems.length === 0) return null;

  return (
    <div className="py-10 bg-[#FFF9F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#54243F] hover:text-[#E9A5BE] mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('checkout.backToCart')}</span>
          </Link>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F]">
            {t('checkout.title')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877] mt-1">
            {t('checkout.subtitle')}
          </p>
        </div>

        {errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-xs text-red-700">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmitOrder}>
          {/* Invisible anti-bot honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website_hp">Site web</label>
            <input
              id="website_hp"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
            {/* Customer & Address Form (2nd on mobile so customer sees order first, left on desktop) */}
            <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
              {/* Coordonnées Client */}
              <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 pb-3 border-b border-[#F5DCE5]">
                  <span className="w-7 h-7 rounded-full bg-[#54243F] text-white flex items-center justify-center font-bold text-xs">
                    1
                  </span>
                  <h2 className="font-serif font-bold text-base text-[#54243F]">
                    {t('checkout.step1Title')}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      {t('checkout.fullName')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={t('checkout.fullNamePlaceholder')}
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full px-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      {t('checkout.phone')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder={t('checkout.phonePlaceholder')}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                    />
                    <p className="text-[10px] text-[#6f6877] mt-1">
                      {t('checkout.phoneHint')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Adresse de Livraison */}
              <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 pb-3 border-b border-[#F5DCE5]">
                  <span className="w-7 h-7 rounded-full bg-[#54243F] text-white flex items-center justify-center font-bold text-xs">
                    2
                  </span>
                  <h2 className="font-serif font-bold text-base text-[#54243F]">
                    {t('checkout.step2Title')}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Wilaya selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      {t('checkout.wilaya')} <span className="text-red-500">*</span>
                    </label>
                    {loadingWilayas ? (
                      <div className="h-10 bg-gray-100 rounded-xl animate-pulse" />
                    ) : (
                      <select
                        required
                        value={formData.wilayaId}
                        onChange={handleWilayaChange}
                        className="w-full px-3.5 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                      >
                        <option value="">{t('checkout.selectWilaya')}</option>
                        {wilayas.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.code} - {lang === 'ar' && w.name_ar ? w.name_ar : w.name} ({parseFloat(formData.deliveryType === 'stop_desk' ? (w.stop_desk_fee ?? w.delivery_fee) : w.delivery_fee).toLocaleString()} {currency})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Delivery Mode: Home vs Stop-Desk */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      Mode de Livraison
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, deliveryType: 'home' })}
                        className={`p-3 rounded-2xl border-2 text-left text-xs transition-all flex items-center justify-between ${
                          formData.deliveryType === 'home'
                            ? 'border-[#54243F] bg-[#FFF9F7] text-[#54243F]'
                            : 'border-[#F5DCE5] bg-white text-[#6f6877]'
                        }`}
                      >
                        <div>
                          <p className="font-bold">Livraison à Domicile</p>
                          <p className="text-[10px]">Remise directe devant chez vous</p>
                        </div>
                        <span className="font-bold text-sm text-[#54243F]">
                          {selectedWilaya ? `${parseFloat(selectedWilaya.delivery_fee).toLocaleString()} ${currency}` : '—'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, deliveryType: 'stop_desk' })}
                        className={`p-3 rounded-2xl border-2 text-left text-xs transition-all flex items-center justify-between ${
                          formData.deliveryType === 'stop_desk'
                            ? 'border-emerald-700 bg-emerald-50/50 text-emerald-900'
                            : 'border-[#F5DCE5] bg-white text-[#6f6877]'
                        }`}
                      >
                        <div>
                          <p className="font-bold">Stop-Desk (Bureau / Point Relais)</p>
                          <p className="text-[10px]">Tarif réduit — Retrait en agence</p>
                        </div>
                        <span className="font-bold text-sm text-emerald-700">
                          {selectedWilaya ? `${parseFloat(selectedWilaya.stop_desk_fee ?? selectedWilaya.delivery_fee).toLocaleString()} ${currency}` : '—'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Baladiya / Commune */}
                  <div>
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      Baladiya / {t('checkout.commune')} <span className="text-red-500">*</span>
                    </label>
                    {loadingCommunes ? (
                      <div className="h-10 bg-gray-100 rounded-xl animate-pulse" />
                    ) : communes.length > 0 ? (
                      <select
                        required
                        value={formData.commune}
                        onChange={(e) => setFormData({ ...formData, commune: e.target.value })}
                        className="w-full px-3.5 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                      >
                        <option value="">-- Choisir la baladiya --</option>
                        {communes.map((c) => {
                          const label = lang === 'ar' && c.commune_name ? c.commune_name : c.commune_name_ascii;
                          return (
                            <option key={c.id} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        placeholder={t('checkout.communePlaceholder')}
                        value={formData.commune}
                        onChange={(e) => setFormData({ ...formData, commune: e.target.value })}
                        className="w-full px-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                      />
                    )}
                  </div>

                  {/* Detailed Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      {t('checkout.address')} <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder={t('checkout.addressPlaceholder')}
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full px-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>

                  {/* Commentaire de commande */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                      Commentaire de commande (optionnel)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder={t('checkout.notesPlaceholder')}
                      value={formData.orderNotes}
                      onChange={(e) => setFormData({ ...formData, orderNotes: e.target.value })}
                      className="w-full px-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>
                </div>
              </div>

              {/* Mode de Paiement */}
              <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-[#F5DCE5]">
                  <span className="w-7 h-7 rounded-full bg-[#54243F] text-white flex items-center justify-center font-bold text-xs">
                    3
                  </span>
                  <h2 className="font-serif font-bold text-base text-[#54243F]">
                    {t('checkout.step3Title')}
                  </h2>
                </div>

                <div className="p-4 bg-[#FFF9F7] rounded-2xl border-2 border-[#54243F] flex items-start gap-4">
                  <div className="mt-1">
                    <div className="w-4 h-4 rounded-full border-4 border-[#54243F] bg-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-[#54243F] flex items-center gap-2">
                      <span>{t('checkout.codTitle')}</span>
                      <span className="bg-[#E9A5BE] text-[#54243F] text-[10px] px-2 py-0.5 rounded-full font-bold">
                        {t('checkout.codBadge')}
                      </span>
                    </h4>
                    <p className="text-[11px] text-[#6f6877] mt-1 leading-relaxed">
                      {t('checkout.codDesc')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Mobile Submit Button (shown right after filling form so no scrolling back up needed) */}
              <div className="lg:hidden space-y-2.5 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#54243F] hover:bg-[#431a32] text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {submitting
                      ? t('checkout.submitting')
                      : `${t('checkout.confirmOrder')} • ${finalTotal.toLocaleString()} ${currency}`}
                  </span>
                </button>
                <p className="text-[11px] text-[#6f6877] text-center leading-relaxed">
                  {t('checkout.termsNote')}
                </p>
              </div>
            </div>

            {/* Order Summary (1st at top on mobile/phone screens, right sticky on desktop) */}
            <div className="lg:col-span-5 order-1 lg:order-2">
              <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-5 sm:p-8 lg:sticky lg:top-28 space-y-5">
                <h2 className="font-serif font-bold text-base text-[#54243F] pb-3 border-b border-[#F5DCE5]">
                  {t('checkout.summaryTitle', { count: cartItems.length })}
                </h2>

                {/* Items scroll list */}
                <div className="max-h-64 overflow-y-auto space-y-3 pr-1 divide-y divide-[#F5DCE5]/60">
                  {cartItems.map((item) => (
                    <div key={item.cartKey || item.id} className="pt-3 first:pt-0 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImageUrl(item.image_url)}
                          alt={item.name}
                          className="w-12 h-12 rounded-xl object-cover border border-[#F5DCE5] bg-[#FFF9F7]"
                        />
                        <div>
                          <p className="font-serif font-bold text-[#54243F] line-clamp-1">
                            {item.name}
                            {item.variant_label ? ` (${item.variant_label})` : ''}
                          </p>
                          <p className="text-[#6f6877] text-[11px]">
                            {t('checkout.quantityLabel')} <strong>{item.quantity}</strong> × {item.price.toLocaleString()} {currency}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-[#54243F] whitespace-nowrap">
                        {(item.price * item.quantity).toLocaleString()} {currency}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Price Calculations */}
                <div className="pt-4 border-t border-[#F5DCE5] space-y-2.5 text-xs">
                  <div className="flex justify-between text-[#6f6877]">
                    <span>{t('checkout.itemsSubtotal')}</span>
                    <span className="font-semibold text-[#54243F]">
                      {cartSubtotal.toLocaleString()} {currency}
                    </span>
                  </div>

                  <div className="flex justify-between text-[#6f6877]">
                    <span className="flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-[#54243F]" />
                      <span>{t('checkout.deliveryLabel', { wilaya: selectedWilaya ? (lang === 'ar' && selectedWilaya.name_ar ? selectedWilaya.name_ar : selectedWilaya.name) : t('checkout.wilaya') })}</span>
                    </span>
                    <span className="font-semibold text-[#54243F]">
                      {selectedWilaya ? `${deliveryFee.toLocaleString()} ${currency}` : `0 ${currency}`}
                    </span>
                  </div>

                  {selectedWilaya && selectedWilaya.estimated_delivery_days && (
                    <p className="text-[10px] text-[#6f6877] italic text-end">
                      {t('checkout.estimatedDelay', { days: selectedWilaya.estimated_delivery_days })}
                    </p>
                  )}

                  <div className="pt-3 border-t border-[#F5DCE5] flex justify-between items-baseline">
                    <span className="font-serif font-bold text-base text-[#54243F]">
                      {t('checkout.finalTotal')}
                    </span>
                    <span className="font-bold text-2xl text-[#54243F]">
                      {finalTotal.toLocaleString()} {currency}
                    </span>
                  </div>
                </div>

                {/* Desktop Submit button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="hidden lg:flex w-full bg-[#54243F] hover:bg-[#431a32] text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-wider items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>{submitting ? t('checkout.submitting') : t('checkout.confirmOrder')}</span>
                </button>

                <p className="hidden lg:block text-[11px] text-[#6f6877] text-center leading-relaxed">
                  {t('checkout.termsNote')}
                </p>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
