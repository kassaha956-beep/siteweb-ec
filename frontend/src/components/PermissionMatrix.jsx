'use client';

import React from 'react';
import { Check, CheckSquare, Square } from 'lucide-react';

/**
 * Reusable grouped privilege checklist for assigning permissions to workers or role policies.
 */
export default function PermissionMatrix({
  groups = [],
  allPermissions = [],
  selectedPermissions = [],
  onChange,
  disabled = false,
}) {
  const selectedSet = new Set(selectedPermissions);

  const togglePermission = (permKey) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    if (next.has(permKey)) {
      next.delete(permKey);
    } else {
      next.add(permKey);
      // Automatically include corresponding .view when granting .manage
      if (permKey.endsWith('.manage')) {
        const viewKey = permKey.replace(/\.manage$/, '.view');
        if (allPermissions.includes(viewKey)) {
          next.add(viewKey);
        }
      }
    }
    onChange(Array.from(next));
  };

  const toggleGroup = (group) => {
    if (disabled) return;
    const groupKeys = group.permissions.map((p) => p.key);
    const allSelected = groupKeys.every((k) => selectedSet.has(k));
    const next = new Set(selectedSet);
    for (const k of groupKeys) {
      if (allSelected) {
        next.delete(k);
      } else {
        next.add(k);
      }
    }
    onChange(Array.from(next));
  };

  const selectAll = () => {
    if (!disabled) onChange([...allPermissions]);
  };

  const clearAll = () => {
    if (!disabled) onChange([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F5DCE5]">
        <span className="text-xs font-semibold text-[#54243F]">
          Privilèges sélectionnés : <strong>{selectedSet.size}</strong> / {allPermissions.length}
        </span>
        {!disabled && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="text-[11px] font-bold text-[#54243F] bg-[#F5DCE5] hover:bg-[#E9A5BE] px-3 py-1 rounded-xl transition-colors"
            >
              Tout sélectionner
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="text-[11px] font-bold text-[#6f6877] bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-xl transition-colors"
            >
              Tout effacer
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
        {groups.map((group) => {
          const groupKeys = group.permissions.map((p) => p.key);
          const allGroupChecked = groupKeys.every((k) => selectedSet.has(k));

          return (
            <div
              key={group.key}
              className="p-3.5 rounded-2xl border border-[#F5DCE5] bg-[#FFF9F7]/70 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-serif font-bold text-xs text-[#54243F]">{group.label}</h4>
                  <p className="text-[10px] text-[#6f6877]">{group.description}</p>
                </div>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    className="text-[#54243F] hover:text-[#E9A5BE] p-1 rounded-lg transition-colors shrink-0"
                    title={allGroupChecked ? 'Désélectionner le groupe' : 'Sélectionner tout le groupe'}
                  >
                    {allGroupChecked ? (
                      <CheckSquare className="w-4 h-4 text-[#54243F]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#E9A5BE]" />
                    )}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {group.permissions.map((perm) => {
                  const checked = selectedSet.has(perm.key);
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => togglePermission(perm.key)}
                      className={`w-full text-left flex items-start gap-2.5 p-2 rounded-xl border text-xs transition-all ${
                        checked
                          ? 'bg-white border-[#54243F] shadow-sm'
                          : 'bg-white/50 border-[#F5DCE5] hover:border-[#E9A5BE]'
                      } ${disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                          checked
                            ? 'bg-[#54243F] border-[#54243F] text-white'
                            : 'bg-white border-[#E9A5BE]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[11px] text-[#343039]">{perm.label}</p>
                        <p className="text-[10px] text-[#6f6877] leading-snug">{perm.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
