'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('biyodo_cart');
      if (stored) {
        setCartItems(JSON.parse(stored));
      }
      const storedCoupon = localStorage.getItem('biyodo_coupon');
      if (storedCoupon) {
        setAppliedCoupon(JSON.parse(storedCoupon));
      }
    } catch (e) {
      console.error('Error loading cart from localStorage', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('biyodo_cart', JSON.stringify(cartItems));
    }
  }, [cartItems, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      if (appliedCoupon) {
        localStorage.setItem('biyodo_coupon', JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem('biyodo_coupon');
      }
    }
  }, [appliedCoupon, isLoaded]);

  const addToCart = (product, quantity = 1, variant = null) => {
    const cartKey = variant ? `${product.id}-${variant.id}` : `${product.id}`;
    setCartItems((prev) => {
      const existing = prev.find((item) => (item.cartKey || `${item.id}`) === cartKey);
      const rawPrice = variant ? variant.price : product.price;
      const rawDiscount = variant ? variant.discount_price : product.discount_price;
      const effectivePrice = rawDiscount && parseFloat(rawDiscount) > 0
        ? parseFloat(rawDiscount)
        : parseFloat(rawPrice);

      const maxStock = variant && variant.stock_quantity !== undefined
        ? variant.stock_quantity
        : product.stock_quantity !== undefined
          ? product.stock_quantity
          : 999;

      if (existing) {
        const newQty = Math.min(existing.quantity + quantity, maxStock);
        return prev.map((item) =>
          (item.cartKey || `${item.id}`) === cartKey ? { ...item, quantity: newQty } : item
        );
      } else {
        const initialQty = Math.min(quantity, maxStock);
        return [
          ...prev,
          {
            cartKey,
            id: product.id,
            variant_id: variant ? variant.id : null,
            variant_label: variant ? variant.label : null,
            name: product.name,
            slug: product.slug,
            price: effectivePrice,
            original_price: parseFloat(rawPrice),
            image_url: product.primary_image || (product.images && product.images[0]?.image_url) || '',
            category_name: product.category_name || '',
            is_pack: Boolean(product.is_pack === 1 || product.is_pack === true || (product.pack_items_count || 0) > 0),
            pack_items_count: Number(product.pack_items_count || (Array.isArray(product.pack_items) ? product.pack_items.length : 0)),
            pack_items: Array.isArray(product.pack_items)
              ? product.pack_items.map((pi) => ({ product_id: pi.product_id, name: pi.name, slug: pi.slug }))
              : [],
            pack_items_summary: product.pack_items_summary || '',
            quantity: initialQty,
            stock_quantity: maxStock,
          },
        ];
      }
    });
    setIsCartOpen(true);
  };

  const updateQuantity = (targetKey, quantity) => {
    const keyStr = String(targetKey);
    if (quantity <= 0) {
      removeFromCart(keyStr);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => {
        if ((item.cartKey || `${item.id}`) === keyStr || `${item.id}` === keyStr) {
          const maxStock = item.stock_quantity !== undefined ? item.stock_quantity : 999;
          return { ...item, quantity: Math.min(quantity, maxStock) };
        }
        return item;
      })
    );
  };

  const removeFromCart = (targetKey) => {
    const keyStr = String(targetKey);
    setCartItems((prev) =>
      prev.filter((item) => (item.cartKey || `${item.id}`) !== keyStr && `${item.id}` !== keyStr)
    );
  };

  const clearCart = () => {
    setCartItems([]);
    setAppliedCoupon(null);
    setIsCartOpen(false);
    localStorage.removeItem('biyodo_cart');
    localStorage.removeItem('biyodo_coupon');
  };

  const applyCoupon = (coupon) => {
    setAppliedCoupon(coupon);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const cartSubtotal = cartItems.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0
  );

  const couponDiscount = appliedCoupon
    ? appliedCoupon.discount_type === 'percentage'
      ? Math.round((cartSubtotal * appliedCoupon.discount_value) / 100)
      : Math.min(appliedCoupon.discount_value, cartSubtotal)
    : 0;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        isLoaded,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        appliedCoupon,
        couponDiscount,
        applyCoupon,
        removeCoupon,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
