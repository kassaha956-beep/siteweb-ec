'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import { productService } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';

export default function SearchableProductSelect({
  value,
  selectedLabel = '',
  initialProducts = [],
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 250);
  const [options, setOptions] = useState(initialProducts);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    productService
      .getProducts({
        admin: 'true',
        limit: 30,
        search: debouncedQuery || undefined,
      })
      .then((res) => {
        if (res.data?.data) setOptions(res.data.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [debouncedQuery, open]);

  const currentMatch =
    options.find((p) => String(p.id) === String(value)) ||
    initialProducts.find((p) => String(p.id) === String(value));
  const displayLabel = selectedLabel || (currentMatch ? `${currentMatch.name} (Stock: ${currentMatch.stock_quantity})` : '');

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] text-xs flex items-center justify-between gap-2 text-left"
      >
        <span className={`truncate ${displayLabel ? 'font-semibold' : 'text-[#6f6877]'}`}>
          {displayLabel || '-- Choisir un produit --'}
        </span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#54243F]" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-[#E9A5BE] rounded-2xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-[#F5DCE5] bg-[#FFF9F7] relative">
            <input
              type="text"
              autoFocus
              placeholder="Rechercher par nom ou SKU..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-7 pr-7 py-1.5 text-xs border border-[#E9A5BE] rounded-lg bg-white focus:outline-none focus:border-[#54243F]"
            />
            <Search className="w-3.5 h-3.5 text-[#54243F] absolute left-4 top-4" />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-4 top-4 text-gray-400 hover:text-[#54243F]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-[#F5DCE5]/50">
            {loading ? (
              <p className="p-3 text-center text-[11px] text-[#6f6877]">Recherche...</p>
            ) : options.length === 0 ? (
              <p className="p-3 text-center text-[11px] text-[#6f6877]">Aucun produit trouvé.</p>
            ) : (
              options.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelect(p);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs hover:bg-[#FFF9F7] flex items-center justify-between gap-2 ${
                    String(p.id) === String(value) ? 'bg-[#F5DCE5]/50 font-bold' : ''
                  }`}
                >
                  <span className="truncate text-[#54243F]">{p.name}</span>
                  <span className="text-[10px] text-[#6f6877] shrink-0">
                    Stock: {p.stock_quantity}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
