'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag, ShieldCheck, Tag, ArrowLeft, Truck, AlertCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { wilayaService, couponService, resolveImageUrl } from '../../services/api';
import SuggestedProductsSection from '../../components/SuggestedProductsSection';

export default function CartPage() {
  const { t, lang } = useLanguage();
  const currency = t('common.currency');
  const router = useRouter();
  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartSubtotal,
    appliedCoupon,
    couponDiscount,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [wilayas, setWilayas] = useState([]);
  const [selectedWilayaId, setSelectedWilayaId] = useState('');
  const [communes, setCommunes] = useState([]);
  const [selectedCommune, setSelectedCommune] = useState('');
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [deliveryType, setDeliveryType] = useState('home');
  const [estimatedDeliveryFee, setEstimatedDeliveryFee] = useState(null);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [recentPurchasedIds, setRecentPurchasedIds] = useState([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('biyodo_recent_purchases');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecentPurchasedIds(parsed);
        }
      }
    } catch (e) {
      console.error('Error reading recent purchases', e);
    }
  }, []);

  // Load wilayas for shipping estimate
  useEffect(() => {
    let savedPref = null;
    try {
      const raw = localStorage.getItem('biyodo_delivery_pref');
      if (raw) savedPref = JSON.parse(raw);
    } catch {}

    if (savedPref) {
      if (savedPref.fullName) setFullName(savedPref.fullName);
      if (savedPref.phone) setPhone(savedPref.phone);
      if (savedPref.orderNotes) setOrderNotes(savedPref.orderNotes);
    }

    wilayaService.getWilayas()
      .then((res) => {
        if (res.data && res.data.data) {
          setWilayas(res.data.data);
          const preferred = savedPref?.wilayaId
            ? res.data.data.find((w) => String(w.id) === String(savedPref.wilayaId))
            : null;
          const alger = preferred || res.data.data.find((w) => w.code === '16');
          if (alger) {
            const mode = savedPref?.deliveryType === 'stop_desk' ? 'stop_desk' : 'home';
            setDeliveryType(mode);
            setSelectedWilayaId(alger.id);
            if (savedPref?.commune) setSelectedCommune(savedPref.commune);
            setEstimatedDeliveryFee(getFeeForWilaya(alger, mode));
          }
        }
      })
      .catch((err) => console.error(err));
  }, []);

  // Load baladiyas whenever selectedWilayaId changes
  useEffect(() => {
    if (!selectedWilayaId) {
      setCommunes([]);
      return;
    }
    setLoadingCommunes(true);
    wilayaService
      .getCommunes(selectedWilayaId)
      .then((res) => {
        setCommunes(res.data?.data || []);
      })
      .catch(() => setCommunes([]))
      .finally(() => setLoadingCommunes(false));
  }, [selectedWilayaId]);

  const saveDeliveryPref = (overrides = {}) => {
    try {
      localStorage.setItem(
        'biyodo_delivery_pref',
        JSON.stringify({
          wilayaId: overrides.wilayaId !== undefined ? overrides.wilayaId : selectedWilayaId,
          commune: overrides.commune !== undefined ? overrides.commune : selectedCommune,
          deliveryType: overrides.deliveryType !== undefined ? overrides.deliveryType : deliveryType,
          fullName: overrides.fullName !== undefined ? overrides.fullName : fullName,
          phone: overrides.phone !== undefined ? overrides.phone : phone,
          orderNotes: overrides.orderNotes !== undefined ? overrides.orderNotes : orderNotes,
        })
      );
    } catch {}
  };

  const getFeeForWilaya = (w, mode) => {
    if (!w) return null;
    return mode === 'stop_desk'
      ? parseFloat(w.stop_desk_fee ?? w.delivery_fee)
      : parseFloat(w.delivery_fee);
  };

  const handleWilayaChange = (e) => {
    const wId = parseInt(e.target.value, 10);
    setSelectedWilayaId(wId);
    setSelectedCommune('');
    const found = wilayas.find((w) => w.id === wId);
    setEstimatedDeliveryFee(getFeeForWilaya(found, deliveryType));
    saveDeliveryPref({ wilayaId: wId, commune: '' });
  };

  const handleCommuneChange = (val) => {
    setSelectedCommune(val);
    saveDeliveryPref({ commune: val });
  };

  const handleDeliveryTypeChange = (mode) => {
    setDeliveryType(mode);
    const found = wilayas.find((w) => w.id === Number(selectedWilayaId));
    setEstimatedDeliveryFee(getFeeForWilaya(found, mode));
    saveDeliveryPref({ deliveryType: mode });
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setCouponLoading(true);
    setCouponError('');
    setCouponSuccess('');

    try {
      const res = await couponService.validateCoupon(couponCodeInput.trim(), cartSubtotal);
      if (res.data && res.data.success) {
        applyCoupon(res.data.coupon);
        setCouponSuccess(t('cart.promoSuccess', { code: res.data.coupon.code }));
        setCouponCodeInput('');
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('cart.promoError');
      setCouponError(msg);
    } finally {
      setCouponLoading(false);
    }
  };

  const finalTotal = Math.max(
    0,
    cartSubtotal - couponDiscount + (estimatedDeliveryFee !== null ? estimatedDeliveryFee : 0)
  );

  if (cartItems.length === 0) {
    return (
      <div className="py-20 bg-[#FFF9F7]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-[#F5DCE5] flex items-center justify-center text-[#54243F]">
            <ShoppingBag className="w-10 h-10 opacity-70" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#54243F]">
            {t('cart.emptyPageTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6f6877] leading-relaxed">
            {t('cart.emptyPageDesc')}
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="inline-block bg-[#54243F] text-white px-8 py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-[#431a32] shadow-md transition-all"
            >
              {t('cart.discoverShop')}
            </Link>
          </div>
        </div>

        {recentPurchasedIds.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-[#F5DCE5]">
            <SuggestedProductsSection
              productIds={recentPurchasedIds}
              title={t('cart.recentTitle')}
              subtitle={t('cart.recentSubtitle')}
              limit={4}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="py-10 bg-[#FFF9F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#54243F] mb-8">
          {t('cart.pageTitle')}
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Cart items table */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow overflow-hidden">
              <div className="p-6 border-b border-[#F5DCE5] flex justify-between items-center bg-[#FFF9F7]">
                <span className="font-serif font-bold text-sm text-[#54243F]">
                  {t('cart.selectedItems', { count: cartItems.length })}
                </span>
                <button
                  onClick={clearCart}
                  className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('cart.clearCart')}</span>
                </button>
              </div>

              <div className="divide-y divide-[#F5DCE5]">
                {cartItems.map((item) => {
                  const key = item.cartKey || `${item.id}`;
                  return (
                  <div
                    key={key}
                    className={`p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between ${
                      item.is_pack ? 'bg-[#FFF9F7]/70 border-l-4 border-l-[#54243F]' : ''
                    }`}
                  >
                    <div className="flex gap-4 items-center">
                      <img
                        src={resolveImageUrl(item.image_url)}
                        alt={item.name}
                        className="w-20 h-20 rounded-2xl object-cover bg-[#FFF9F7] border border-[#F5DCE5]"
                      />
                      <div>
                        {item.category_name && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#E9A5BE]">
                            {item.category_name}
                          </span>
                        )}
                        <h3 className="font-serif text-sm font-bold text-[#54243F]">
                          {item.name}
                          {item.is_pack && (
                            <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-sans font-bold uppercase tracking-wider bg-gradient-to-r from-[#54243F] to-[#7a3159] text-[#FFF9F7] ring-1 ring-[#E9A5BE]/70 px-2.5 py-0.5 rounded-full shadow-sm">
                              ✨ Pack • {item.pack_items?.length || item.pack_items_count || 'Multi'} produits
                            </span>
                          )}
                          {item.variant_label && (
                            <span className="ml-2 text-[11px] font-sans font-semibold bg-[#F5DCE5] text-[#54243F] px-2 py-0.5 rounded-full">
                              {item.variant_label}
                            </span>
                          )}
                        </h3>
                        {item.is_pack && (item.pack_items?.length > 0 || item.pack_items_summary) && (
                          <p className="text-[11px] text-[#6f6877] mt-0.5">
                            Inclut : {item.pack_items?.length > 0 ? item.pack_items.map((pi) => pi.name).join(' • ') : item.pack_items_summary}
                          </p>
                        )}
                        <p className="text-xs font-semibold text-[#54243F] mt-1">
                          {item.price.toLocaleString()} {currency}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between w-full sm:w-auto gap-6">
                      {/* Quantity control */}
                      <div className="flex items-center border border-[#E9A5BE] rounded-xl overflow-hidden bg-[#FFF9F7]">
                        <button
                          onClick={() => updateQuantity(key, item.quantity - 1)}
                          className="px-3 py-1.5 text-[#54243F] hover:bg-[#F5DCE5] transition-colors"
                          aria-label={t('common.decrease')}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-bold text-[#54243F]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(key, item.quantity + 1)}
                          className="px-3 py-1.5 text-[#54243F] hover:bg-[#F5DCE5] transition-colors"
                          aria-label={t('common.increase')}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Total */}
                      <div className="text-right min-w-[90px]">
                        <p className="font-bold text-sm text-[#54243F]">
                          {(item.price * item.quantity).toLocaleString()} {currency}
                        </p>
                      </div>

                      {/* Delete */}
                      <button
                        onClick={() => removeFromCart(key)}
                        className="text-gray-400 hover:text-red-500 p-1.5 transition-colors"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <Link
                href="/shop"
                className="text-xs font-bold text-[#54243F] hover:text-[#E9A5BE] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t('cart.continueShopping')}</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Summary, Coupon & Delivery Estimation */}
          <div className="lg:col-span-4 space-y-6">
            {/* Order Summary Box */}
            <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 space-y-5">
              <h2 className="font-serif font-bold text-base text-[#54243F] pb-3 border-b border-[#F5DCE5]">
                {t('cart.summaryTitle')}
              </h2>

              <div className="space-y-3 text-xs text-[#343039]">
                <div className="flex justify-between">
                  <span className="text-[#6f6877]">{t('cart.productsSubtotal')}</span>
                  <span className="font-bold text-sm text-[#54243F]">
                    {cartSubtotal.toLocaleString()} {currency}
                  </span>
                </div>

                {/* Customer & Delivery estimator */}
                <div className="pt-2 border-t border-[#F5DCE5] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6f6877] flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-[#54243F]" />
                      <span>{t('cart.estimatedDelivery')}</span>
                    </span>
                    <span className="font-bold text-[#54243F]">
                      {estimatedDeliveryFee !== null
                        ? `${estimatedDeliveryFee.toLocaleString()} ${currency}`
                        : t('cart.selectWilayaShort')}
                    </span>
                  </div>

                  <div>
                    <input
                      type="text"
                      placeholder="Nom et Prénom *"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        saveDeliveryPref({ fullName: e.target.value });
                      }}
                      className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>

                  <div>
                    <input
                      type="tel"
                      placeholder="Numéro de téléphone (ex: 05XX XX XX XX) *"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        saveDeliveryPref({ phone: e.target.value });
                      }}
                      className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>

                  <div>
                    <select
                      value={selectedWilayaId}
                      onChange={handleWilayaChange}
                      className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                    >
                      <option value="">{t('cart.selectYourWilaya')}</option>
                      {wilayas.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.code} - {lang === 'ar' && w.name_ar ? w.name_ar : w.name} ({parseFloat(deliveryType === 'stop_desk' ? (w.stop_desk_fee ?? w.delivery_fee) : w.delivery_fee).toLocaleString()} {currency})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    {loadingCommunes ? (
                      <div className="h-9 bg-gray-100 rounded-xl animate-pulse" />
                    ) : communes.length > 0 ? (
                      <select
                        value={selectedCommune}
                        onChange={(e) => handleCommuneChange(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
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
                        placeholder="Baladiya / Commune"
                        value={selectedCommune}
                        onChange={(e) => handleCommuneChange(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDeliveryTypeChange('home')}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all ${
                        deliveryType === 'home'
                          ? 'bg-[#54243F] text-white border-[#54243F]'
                          : 'bg-[#FFF9F7] text-[#54243F] border-[#E9A5BE]'
                      }`}
                    >
                      À Domicile
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeliveryTypeChange('stop_desk')}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all ${
                        deliveryType === 'stop_desk'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-[#FFF9F7] text-[#54243F] border-[#E9A5BE]'
                      }`}
                    >
                      Stop-Desk (Bureau)
                    </button>
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder="Commentaire de commande (optionnel)..."
                      value={orderNotes}
                      onChange={(e) => {
                        setOrderNotes(e.target.value);
                        saveDeliveryPref({ orderNotes: e.target.value });
                      }}
                      className="w-full text-xs p-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
                    />
                  </div>
                </div>

                {/* Total */}
                <div className="pt-4 border-t border-[#F5DCE5] flex justify-between items-baseline">
                  <span className="font-serif font-bold text-base text-[#54243F]">{t('cart.totalTtc')}</span>
                  <span className="font-bold text-2xl text-[#54243F]">
                    {finalTotal.toLocaleString()} {currency}
                  </span>
                </div>
              </div>

              {/* Checkout CTA */}
              <Link
                href="/checkout"
                className="w-full bg-[#54243F] hover:bg-[#431a32] text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all"
              >
                <span>{t('cart.placeOrder')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <div className="flex items-center justify-center gap-2 text-[11px] text-[#6f6877] text-center pt-1">
                <ShieldCheck className="w-4 h-4 text-[#54243F]" />
                <span>{t('cart.codNote')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cart-based suggestions */}
        <SuggestedProductsSection
          productIds={cartItems.map((item) => item.id)}
          title={t('cart.cartSuggestionsTitle')}
          subtitle={t('cart.cartSuggestionsSubtitle')}
          limit={4}
          className="mt-16 pt-12 border-t border-[#F5DCE5]"
        />
      </div>
    </div>
  );
}
