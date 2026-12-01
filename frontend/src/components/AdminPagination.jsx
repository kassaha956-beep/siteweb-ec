'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable Admin Pagination Bar with per-page selector and page numbers.
 */
export default function AdminPagination({
  page = 1,
  totalPages = 1,
  total = 0,
  limit = 20,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 20, 50, 100],
  itemLabel = 'éléments',
}) {
  const safeTotalPages = Math.max(totalPages || 1, 1);
  const safePage = Math.min(Math.max(page || 1, 1), safeTotalPages);
  const startItem = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const endItem = Math.min(safePage * limit, total);

  // Build compact page number list with ellipsis
  const getPageNumbers = () => {
    const pages = [];
    if (safeTotalPages <= 7) {
      for (let i = 1; i <= safeTotalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1);
    if (safePage > 3) pages.push('...');

    const start = Math.max(2, safePage - 1);
    const end = Math.min(safeTotalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);

    if (safePage < safeTotalPages - 2) pages.push('...');
    pages.push(safeTotalPages);
    return pages;
  };

  return (
    <div className="px-4 py-3.5 bg-[#FFF9F7]/70 border-t border-[#F5DCE5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
      {/* Left: Range summary + Per-page selector */}
      <div className="flex flex-wrap items-center gap-3 text-[#6f6877]">
        <span>
          Affichage <strong className="text-[#54243F]">{startItem}–{endItem}</strong> sur{' '}
          <strong className="text-[#54243F]">{total.toLocaleString('fr-FR')}</strong> {itemLabel}
        </span>

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span>Par page :</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(parseInt(e.target.value, 10))}
              className="px-2 py-1 border border-[#E9A5BE] rounded-lg bg-white text-[#54243F] font-bold focus:outline-none focus:border-[#54243F]"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Page buttons */}
      {safeTotalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E9A5BE] bg-white text-[#54243F] font-semibold disabled:opacity-40 hover:bg-[#F5DCE5] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Précédent</span>
          </button>

          {getPageNumbers().map((p, idx) =>
            p === '...' ? (
              <span key={`dots-${idx}`} className="px-2 text-[#6f6877]">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`min-w-[30px] h-7 px-2 rounded-lg font-bold transition-colors ${
                  p === safePage
                    ? 'bg-[#54243F] text-white shadow-sm'
                    : 'bg-white border border-[#F5DCE5] text-[#54243F] hover:bg-[#F5DCE5]'
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E9A5BE] bg-white text-[#54243F] font-semibold disabled:opacity-40 hover:bg-[#F5DCE5] transition-colors"
          >
            <span className="hidden sm:inline">Suivant</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
