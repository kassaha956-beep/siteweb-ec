'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ShoppingBag, ChevronRight, Star, Truck, ShieldCheck, RefreshCw, Heart, Plus, Minus, Check, ArrowLeft, MessageCircle } from 'lucide-react';
import SuggestedProductsSection from '../../../components/SuggestedProductsSection';
import AnimatedText from '../../../components/AnimatedText';
import { useCart } from '../../../context/CartContext';
import { useWishlist } from '../../../context/WishlistContext';
import { useLanguage } from '../../../context/LanguageContext';
import { productService, reviewService, resolveImageUrl } from '../../../services/api';
import { buildWhatsAppUrl, buildProductWhatsAppMessage } from '../../../utils/whatsapp';

export default function ProductDetailPage() {
  const { t } = useLanguage();
  const currency = t('common.currency');
  const params = useParams();
  const router = useRouter();
  const { idOrSlug } = params;
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('description');
  const [loading, setLoading] = useState(true);
  const [addedNotice, setAddedNotice] = useState(false);

  // Verified Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewMeta, setReviewMeta] = useState({ avg_rating: 0, reviews_count: 0 });
  const [reviewForm, setReviewForm] = useState({
    order_reference: '',
    phone: '',
    reviewer_name: '',
    skin_type: 'Peau normale',
    rating: 5,
    comment: '',
  });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!idOrSlug) return;
    setLoading(true);
    productService.getProduct(idOrSlug)
      .then((res) => {
        if (res.data && res.data.data) {
          const prod = res.data.data;
          setProduct(prod);
          if (Array.isArray(prod.variants) && prod.variants.length > 0) {
            const firstInStock = prod.variants.find((v) => v.stock_quantity > 0) || prod.variants[0];
            setSelectedVariant(firstInStock);
          } else {
            setSelectedVariant(null);
          }
          const defaultImg = (prod.images && prod.images.length > 0)
            ? prod.images[0].image_url
            : prod.primary_image || '';
          setSelectedImage(defaultImg);

          reviewService
            .getProductReviews(prod.id)
            .then((revRes) => {
              if (revRes.data?.data) setReviews(revRes.data.data);
              if (revRes.data?.meta) setReviewMeta(revRes.data.meta);
            })
            .catch(() => {});
        }
      })
      .catch((err) => console.error('Error loading product details', err))
      .finally(() => setLoading(false));
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-12 h-12 border-4 border-[#E9A5BE] border-t-[#54243F] rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs font-semibold text-[#54243F]">{t('product.loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-serif font-bold text-[#54243F]">{t('product.notFound')}</h2>
        <p className="text-xs text-[#6f6877]">{t('product.notFoundDesc')}</p>
        <Link
          href="/shop"
          className="inline-block bg-[#54243F] text-white px-6 py-2.5 rounded-2xl text-xs font-bold"
        >
          {t('product.backToShop')}
        </Link>
      </div>
    );
  }

  const rawPrice = selectedVariant ? selectedVariant.price : product.price;
  const rawDiscount = selectedVariant ? selectedVariant.discount_price : product.discount_price;
  const price = parseFloat(rawPrice);
  const discountPrice = rawDiscount ? parseFloat(rawDiscount) : null;
  const isDiscounted = discountPrice !== null && discountPrice > 0 && discountPrice < price;
  const effectivePrice = isDiscounted ? discountPrice : price;
  const discountPercent = isDiscounted ? Math.round(((price - discountPrice) / price) * 100) : null;

  const maxStock = selectedVariant ? selectedVariant.stock_quantity : product.stock_quantity;
  const isOutOfStock = maxStock <= 0;
  const wishlisted = isWishlisted(product.id);
  const displayRating = Number(reviewMeta.avg_rating || product.avg_rating || 0);
  const displayReviewsCount = Number(reviewMeta.reviews_count ?? product.reviews_count ?? 0);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity, selectedVariant);
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2500);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewFeedback({ type: '', text: '' });
    setReviewSubmitting(true);
    try {
      const res = await reviewService.submitReview(product.id, reviewForm);
      if (res.data?.success && res.data.data) {
        const nextReviews = [res.data.data, ...reviews];
        setReviews(nextReviews);
        const avg = Number((nextReviews.reduce((s, r) => s + Number(r.rating), 0) / nextReviews.length).toFixed(1));
        setReviewMeta({ avg_rating: avg, reviews_count: nextReviews.length });
        setReviewForm({
          order_reference: '',
          phone: '',
          reviewer_name: '',
          skin_type: 'Peau normale',
          rating: 5,
          comment: '',
        });
        setReviewFeedback({ type: 'success', text: res.data.message });
      }
    } catch (err) {
      setReviewFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Impossible de publier votre avis.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    buildProductWhatsAppMessage({
      productName: product.name,
      variantLabel: selectedVariant?.label,
      price: effectivePrice,
      quantity,
      productUrl: typeof window !== 'undefined' ? window.location.href : '',
    })
  );

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.meta_title || product.name,
    description: product.meta_description || product.short_description || product.description || product.name,
    sku: product.sku || undefined,
    image: selectedImage ? [resolveImageUrl(selectedImage)] : undefined,
    brand: {
      '@type': 'Brand',
      name: 'LORA beauty',
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'DZD',
      price: String(effectivePrice || 0),
      availability: maxStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="py-10 bg-[#FFF9F7]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#6f6877] mb-8">
          <Link href="/" className="hover:text-[#54243F]">{t('common.home')}</Link>
          <ChevronRight className="w-3 h-3 text-[#E9A5BE]" />
          <Link href="/shop" className="hover:text-[#54243F]">{t('common.shop')}</Link>
          {product.category_name && (
            <>
              <ChevronRight className="w-3 h-3 text-[#E9A5BE]" />
              <Link href={`/shop?category=${product.category_slug}`} className="hover:text-[#54243F]">
                {product.category_name}
              </Link>
            </>
          )}
          <ChevronRight className="w-3 h-3 text-[#E9A5BE]" />
          <span className="text-[#54243F] font-semibold truncate max-w-xs">{product.name}</span>
        </div>

        {/* Product Hero: Images Gallery + Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 bg-white p-6 sm:p-10 rounded-[2.5rem] border border-[#F5DCE5] card-shadow mb-16">
          {/* Images Gallery */}
          <div className="lg:col-span-6 space-y-4">
            {/* Main preview */}
            <div className="relative aspect-square w-full rounded-3xl overflow-hidden bg-[#FFF9F7] border border-[#F5DCE5]">
              <img
                src={resolveImageUrl(selectedImage)}
                alt={product.name}
                className="w-full h-full object-cover object-center transition-all duration-300"
              />
              {isDiscounted && (
                <div className="absolute top-4 left-4 bg-[#E9A5BE] text-[#54243F] font-bold text-xs px-3 py-1 rounded-full shadow-md">
                  {t('product.discountBadge', { percent: discountPercent })}
                </div>
              )}
            </div>

            {/* Thumbnail Row */}
            {product.images && product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {product.images.map((img) => (
                  <button
                    key={img.id}
                    onClick={() => setSelectedImage(img.image_url)}
                    className={`w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all flex-shrink-0 ${
                      selectedImage === img.image_url
                        ? 'border-[#54243F] ring-2 ring-[#E9A5BE]'
                        : 'border-[#F5DCE5] hover:border-[#E9A5BE]'
                    }`}
                  >
                    <img src={resolveImageUrl(img.image_url)} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Purchase Box */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {/* Category, Country & SKU */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold uppercase tracking-wider text-[#E9A5BE]">
                    {product.category_name}
                  </span>
                  {product.country_name && (
                    <span className="inline-flex items-center gap-1 bg-[#FFF9F7] border border-[#F5DCE5] text-[#54243F] px-2 py-0.5 rounded-full text-[11px] font-semibold">
                      {product.country_flag && <span>{product.country_flag}</span>}
                      <span>{product.country_name}</span>
                    </span>
                  )}
                </div>
                {product.sku && (
                  <span className="text-[#6f6877]">{t('product.ref')} {product.sku}</span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-[#54243F] leading-tight">
                <AnimatedText text={product.name} />
              </h1>

              {/* Rating */}
              <div className="flex items-center gap-1.5">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      displayReviewsCount === 0 || i < Math.round(displayRating)
                        ? 'fill-[#E9A5BE] text-[#E9A5BE]'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
                <span className="text-xs font-semibold text-[#54243F] ml-1">
                  {displayReviewsCount > 0 ? `${displayRating} / 5` : '5.0 / 5'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="text-xs text-[#6f6877] hover:text-[#54243F] underline"
                >
                  {displayReviewsCount > 0 ? `(${displayReviewsCount} avis vérifié(s))` : t('product.reviews')}
                </button>
              </div>

              {/* Price */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.12 }}
                className="flex items-baseline gap-3 py-2 border-y border-[#F5DCE5]"
              >
                <span className="text-3xl font-bold text-[#54243F]">
                  {effectivePrice.toLocaleString()} {currency}
                </span>
                {isDiscounted && (
                  <span className="text-base text-[#6f6877] line-through">
                    {price.toLocaleString()} {currency}
                  </span>
                )}
                <span className="text-xs text-[#E9A5BE] font-semibold bg-[#F5DCE5] px-2.5 py-1 rounded-full ml-auto">
                  {t('product.ttc')}
                </span>
              </motion.div>

              {/* Short description */}
              {product.short_description && (
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.18 }}
                  className="text-xs sm:text-sm text-[#343039] leading-relaxed"
                >
                  {product.short_description}
                </motion.p>
              )}

              {/* Pack Multi-Products Info (shown when this product is a pack) */}
              {(product.is_pack === 1 || product.is_pack === true) && Array.isArray(product.pack_items) && product.pack_items.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#FFF9F7] border border-[#E9A5BE] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#54243F]">
                      Pack de {product.pack_items.length} produits inclus
                    </span>
                    <span className="text-[10px] font-bold bg-[#54243F] text-[#E9A5BE] px-2.5 py-0.5 rounded-full">
                      Pack Multi-Produits
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {product.pack_items.map((pi) => (
                      <Link
                        key={pi.product_id}
                        href={`/product/${pi.slug || pi.product_id}`}
                        className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white border border-[#F5DCE5] hover:border-[#54243F] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveImageUrl(pi.primary_image)}
                            alt={pi.name}
                            className="w-9 h-9 rounded-lg object-cover border border-[#F5DCE5] shrink-0"
                          />
                          <span className="text-xs font-serif font-bold text-[#54243F] truncate">
                            {pi.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-[#6f6877] shrink-0">
                          Voir →
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Variants Selector */}
              {Array.isArray(product.variants) && product.variants.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="block text-xs font-semibold text-[#54243F]">
                    Contenance / Variante : <strong className="text-[#54243F]">{selectedVariant?.label}</strong>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const active = selectedVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariant(v);
                            setQuantity(1);
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                            active
                              ? 'bg-[#54243F] text-white border-[#54243F] shadow-sm'
                              : 'bg-[#FFF9F7] text-[#54243F] border-[#E9A5BE] hover:bg-[#F5DCE5]'
                          }`}
                        >
                          {v.label} — {parseFloat(v.discount_price || v.price).toLocaleString()} {currency}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Stock Status Indicator */}
              <div className="pt-2">
                {isOutOfStock ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full border border-red-200">
                    <span className="w-2 h-2 rounded-full bg-red-600" />
                    <span>{t('product.tempOutOfStock')}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                    <span>{t('product.inStock', { count: maxStock })}</span>
                  </div>
                )}
              </div>

              {/* Quantity selector & Add to cart CTA */}
              {!isOutOfStock && (
                <div className="pt-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-semibold text-[#54243F]">{t('product.quantity')}</span>
                    <div className="flex items-center border-2 border-[#E9A5BE] rounded-2xl overflow-hidden bg-[#FFF9F7]">
                      <button
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="px-3.5 py-2 text-[#54243F] hover:bg-[#F5DCE5] transition-colors"
                        aria-label={t('common.decrease')}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-4 text-sm font-bold text-[#54243F]">
                        {quantity}
                      </span>
                      <button
                        onClick={() => setQuantity(Math.min(maxStock, quantity + 1))}
                        className="px-3.5 py-2 text-[#54243F] hover:bg-[#F5DCE5] transition-colors"
                        aria-label={t('common.increase')}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={handleAddToCart}
                      className="flex-1 bg-[#54243F] hover:bg-[#431a32] text-white py-4 rounded-2xl font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-3 shadow-lg hover:shadow-xl transition-all active:scale-[0.99]"
                    >
                      <ShoppingBag className="w-5 h-5" />
                      <span>{t('product.addToCartWithPrice', { price: (effectivePrice * quantity).toLocaleString() })}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      className={`px-4 rounded-2xl border-2 transition-all flex items-center justify-center ${
                        wishlisted
                          ? 'bg-[#54243F] text-white border-[#54243F]'
                          : 'bg-[#FFF9F7] text-[#54243F] border-[#E9A5BE] hover:bg-[#F5DCE5]'
                      }`}
                      aria-label={wishlisted ? t('wishlist.remove') : t('wishlist.addToWishlist')}
                    >
                      <Heart className={`w-5 h-5 ${wishlisted ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t('whatsapp.orderBtn')}</span>
                  </a>

                  {addedNotice && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                      <Check className="w-4 h-4" />
                      <span>{t('product.addedSuccess')}</span>
                    </div>
                  )}

                  {/* Suggest Pack if this product belongs to one or more packs */}
                  {Array.isArray(product.containing_packs) && product.containing_packs.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#F5DCE5]/45 border border-[#E9A5BE] space-y-2">
                      <p className="text-xs font-bold text-[#54243F] uppercase tracking-wider">
                        Ce produit est inclus dans un Pack :
                      </p>
                      <div className="space-y-2">
                        {product.containing_packs.map((pack) => (
                          <Link
                            key={pack.id}
                            href={`/product/${pack.slug || pack.id}`}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-[#E9A5BE] hover:border-[#54243F] transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={resolveImageUrl(pack.primary_image)}
                                alt={pack.name}
                                className="w-10 h-10 rounded-lg object-cover border border-[#F5DCE5] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-serif font-bold text-[#54243F] truncate">
                                  {pack.name}
                                </p>
                                <p className="text-[10px] text-[#6f6877]">
                                  Pack de {pack.pack_items_count || 2} produits
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#54243F] shrink-0">
                              {parseFloat(pack.discount_price || pack.price).toLocaleString()} {currency} →
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Guarantees */}
            <div className="grid grid-cols-2 gap-3 pt-6 border-t border-[#F5DCE5] text-xs text-[#343039]">
              <div className="flex items-center gap-2 bg-[#FFF9F7] p-2.5 rounded-xl border border-[#F5DCE5]">
                <Truck className="w-4 h-4 text-[#54243F]" />
                <span>{t('product.delivery58')}</span>
              </div>
              <div className="flex items-center gap-2 bg-[#FFF9F7] p-2.5 rounded-xl border border-[#F5DCE5]">
                <ShieldCheck className="w-4 h-4 text-[#54243F]" />
                <span>{t('product.cod')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Tabs: Description, Conseils, Livraison */}
        <div className="bg-white rounded-[2.5rem] p-6 sm:p-10 border border-[#F5DCE5] card-shadow mb-16">
          <div className="flex border-b border-[#F5DCE5] gap-8 mb-6 overflow-x-auto text-sm font-semibold">
            {[
              { id: 'description', label: t('product.tabs.description') },
              { id: 'ingredients', label: t('product.tabs.ingredients') },
              { id: 'usage', label: t('product.tabs.usage') },
              { id: 'delivery', label: t('product.tabs.delivery') },
             
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-4 transition-all uppercase tracking-wider text-xs whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-b-2 border-[#54243F] text-[#54243F] font-bold'
                    : 'text-[#6f6877] hover:text-[#54243F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="text-xs sm:text-sm text-[#343039] leading-relaxed max-w-3xl"
            >
            {activeTab === 'description' && (
              <div className="space-y-4">
                <p>{product.description || t('product.descriptionDefault')}</p>
                <div className="bg-[#FFF9F7] p-5 rounded-2xl border border-[#F5DCE5] space-y-2 mt-4">
                  <h4 className="font-serif font-bold text-[#54243F] text-sm">{t('product.highlightsTitle')}</h4>
                  <ul className="list-disc list-inside space-y-1 text-xs text-[#6f6877]">
                    {(Array.isArray(t('product.highlights')) ? t('product.highlights') : []).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'ingredients' && (
              <div className="space-y-4">
                {product.key_ingredients ? (
                  <div className="space-y-3">
                    <h4 className="font-serif font-bold text-[#54243F] text-sm">Ingrédients Clés</h4>
                    <div className="flex flex-wrap gap-2">
                      {product.key_ingredients
                        .split(/\r?\n|,/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((ing, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 rounded-full bg-[#FFF9F7] border border-[#F5DCE5] text-[#54243F] text-xs font-semibold"
                          >
                            ✨ {ing}
                          </span>
                        ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <p>{t('product.ingredientsBody')}</p>
                    <p className="text-xs text-[#6f6877] italic">{t('product.ingredientsMain')}</p>
                  </>
                )}
              </div>
            )}

            {activeTab === 'usage' && (
              <div className="space-y-4">
                {product.usage_routine ? (
                  <div className="space-y-3">
                    <h4 className="font-serif font-bold text-[#54243F] text-sm">
                      Comment l&apos;utiliser (Routine Matin / Soir)
                    </h4>
                    <div className="space-y-2.5">
                      {product.usage_routine
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((step, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF9F7] border border-[#F5DCE5]"
                          >
                            <span className="w-6 h-6 rounded-full bg-[#54243F] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              {i + 1}
                            </span>
                            <p className="text-xs sm:text-sm text-[#343039] leading-relaxed">{step}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(Array.isArray(t('product.usageSteps')) ? t('product.usageSteps') : []).map((step, i) => (
                      <p key={i}>{step}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'delivery' && (
              <div className="space-y-3">
                <p>{t('product.deliveryBody')}</p>
                <ul className="list-disc list-inside space-y-1 text-xs text-[#6f6877]">
                  {(Array.isArray(t('product.deliveryZones')) ? t('product.deliveryZones') : []).map((z, i) => (
                    <li key={i}>{z}</li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-none">
                <div className="lg:col-span-7 space-y-4">
                  <h3 className="font-serif font-bold text-lg text-[#54243F]">
                    Avis Clients Vérifiés ({displayReviewsCount})
                  </h3>
                  {reviews.length === 0 ? (
                    <p className="text-xs text-[#6f6877] bg-[#FFF9F7] p-5 rounded-2xl border border-[#F5DCE5]">
                      Aucun avis publié pour ce produit pour le moment. Soyez la première à partager votre expérience avec votre numéro de commande !
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {reviews.map((rev) => (
                        <div key={rev.id} className="p-4 rounded-2xl bg-[#FFF9F7] border border-[#F5DCE5] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#54243F]">{rev.reviewer_name}</span>
                              {rev.skin_type && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E9A5BE] text-[#54243F]">
                                  {rev.skin_type}
                                </span>
                              )}
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                ✓ Achat vérifié
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3 h-3 ${i < rev.rating ? 'fill-[#E9A5BE] text-[#E9A5BE]' : 'text-gray-300'}`}
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-[#343039]">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleSubmitReview}
                    className="bg-[#FFF9F7] p-5 rounded-3xl border border-[#F5DCE5] space-y-3 text-xs"
                  >
                    <h4 className="font-serif font-bold text-sm text-[#54243F]">
                      Laisser un Avis Vérifié
                    </h4>
                    <p className="text-[11px] text-[#6f6877]">
                      Vérification automatique via votre référence de commande (aucun compte requis).
                    </p>
                    {reviewFeedback.text && (
                      <div
                        className={`p-2.5 rounded-xl text-[11px] font-semibold ${
                          reviewFeedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {reviewFeedback.text}
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      placeholder="Référence commande (ex: BYD-2026...)"
                      value={reviewForm.order_reference}
                      onChange={(e) => setReviewForm({ ...reviewForm, order_reference: e.target.value })}
                      className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Téléphone utilisé lors de la commande"
                      value={reviewForm.phone}
                      onChange={(e) => setReviewForm({ ...reviewForm, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={reviewForm.skin_type}
                        onChange={(e) => setReviewForm({ ...reviewForm, skin_type: e.target.value })}
                        className="px-3 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                      >
                        <option value="Peau normale">Peau normale</option>
                        <option value="Peau sèche">Peau sèche</option>
                        <option value="Peau mixte à grasse">Peau mixte à grasse</option>
                        <option value="Peau sensible">Peau sensible</option>
                      </select>
                      <select
                        value={reviewForm.rating}
                        onChange={(e) => setReviewForm({ ...reviewForm, rating: parseInt(e.target.value, 10) })}
                        className="px-3 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                      >
                        <option value={5}>★★★★★ (5/5)</option>
                        <option value={4}>★★★★☆ (4/5)</option>
                        <option value={3}>★★★☆☆ (3/5)</option>
                        <option value={2}>★★☆☆☆ (2/5)</option>
                        <option value={1}>★☆☆☆☆ (1/5)</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={3}
                      placeholder="Votre avis sur ce soin BIYODO..."
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                    />
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="w-full bg-[#54243F] hover:bg-[#431a32] text-white py-2.5 rounded-xl font-bold uppercase tracking-wider disabled:opacity-50"
                    >
                      {reviewSubmitting ? 'Validation...' : 'Publier mon avis'}
                    </button>
                  </form>
                </div>
              </div>
            )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Related / Co-purchased Products Section */}
        {product.related_products && product.related_products.length > 0 && (
          <SuggestedProductsSection
            productIds={[product.id]}
            initialProducts={product.related_products}
            title={t('product.relatedTitle')}
            subtitle={t('product.relatedSubtitle')}
            limit={4}
          />
        )}
      </div>
    </div>
  );
}
