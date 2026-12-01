'use client';

import React, { useState, useEffect, useCallback } from 'react';
import AdminPagination from '../../../components/AdminPagination';
import { adminService } from '../../../services/api';
import { useDebounce } from '../../../hooks/useDebounce';
import {
  ShieldAlert,
  Plus,
  Trash2,
  Search,
  PhoneOff,
  Loader2,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function AdminBlacklistPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newReason, setNewReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const loadBlacklist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getBlacklist({
        page,
        limit,
        search: debouncedSearch || undefined,
      });
      const payload = res.data || {};
      setEntries(payload.data || []);
      if (payload.pagination) {
        setTotal(payload.pagination.total || 0);
        setTotalPages(payload.pagination.totalPages || 1);
      }
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Erreur lors du chargement de la liste noire');
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch]);

  useEffect(() => {
    loadBlacklist();
  }, [loadBlacklist]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, limit]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newPhone.trim()) {
      showNotice('error', 'Veuillez saisir un numéro de téléphone');
      return;
    }
    setSubmitting(true);
    try {
      await adminService.addToBlacklist({
        phone: newPhone.trim(),
        reason: newReason.trim() || 'Bloqué manuellement',
      });
      showNotice('success', 'Numéro ajouté à la liste noire');
      setNewPhone('');
      setNewReason('');
      setShowAddModal(false);
      loadBlacklist();
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Impossible de bloquer ce numéro');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (entry) => {
    if (!window.confirm(`Débloquer le numéro ${entry.phone} ?`)) return;
    try {
      await adminService.removeFromBlacklist(entry.id);
      showNotice('success', `Numéro ${entry.phone} débloqué`);
      loadBlacklist();
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Erreur lors du déblocage');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F] flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-[#FF2E63]" />
            Liste Noire Téléphones
          </h1>
          <p className="text-xs text-[#6f6877] mt-1">
            Bloquez les numéros frauduleux ou à fort taux de retour/annulation avant qu&apos;ils ne passent commande.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF2E63] hover:bg-[#e02454] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Bloquer un numéro
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] p-4 card-shadow flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-[#54243F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par numéro ou motif..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-xs text-[#3A1A26] focus:outline-none focus:border-[#54243F]"
          />
        </div>
        <div className="text-xs font-semibold text-[#54243F]">
          {total} numéro{total > 1 ? 's' : ''} bloqué{total > 1 ? 's' : ''}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-[#9B7280]">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF2E63] mb-2" />
            <span className="text-xs">Chargement de la liste noire...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <PhoneOff className="w-10 h-10 text-[#E5B8C7] mb-3" />
            <p className="text-sm font-semibold text-[#54243F]">Aucun numéro bloqué</p>
            <p className="text-xs text-[#6f6877] mt-1">
              Ajoutez un numéro manuellement ou directement depuis la fiche d&apos;une commande.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFF9F7] border-b border-[#F5DCE5] text-[10px] uppercase tracking-wider text-[#54243F]">
                  <th className="px-4 py-3 font-bold">Téléphone</th>
                  <th className="px-4 py-3 font-bold">Motif</th>
                  <th className="px-4 py-3 font-bold">Historique</th>
                  <th className="px-4 py-3 font-bold">Bloqué par</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]/70 text-xs">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FFF9F7]/60 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#3A1A26]">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        {entry.phone}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[#3A1A26] max-w-xs truncate">
                      {entry.reason || <span className="text-[#9B7280] italic">Aucun motif</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-medium">
                          {entry.total_orders || 0} cmd
                        </span>
                        {(entry.cancelled_orders || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            {entry.cancelled_orders} annul./retour
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#6E4755]">
                      {entry.blocked_by || 'Admin'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#6E4755]">
                      {entry.created_at
                        ? new Date(entry.created_at).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemove(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Débloquer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
          itemLabel="numéros"
        />
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#F5DCE5] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F5DCE5] flex items-center justify-between bg-[#FFF9F7]">
              <h2 className="text-base font-bold text-[#54243F] flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#FF2E63]" />
                Bloquer un numéro de téléphone
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-[#6E4755] hover:bg-[#FCE8EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                  Numéro de téléphone *
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Ex: 0550123456 ou +213550123456"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9A5BE] text-xs text-[#3A1A26] focus:outline-none focus:border-[#54243F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#54243F] mb-1.5">
                  Motif du blocage
                </label>
                <input
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="Ex: Fausse commande répétée, refus de livraison..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9A5BE] text-xs text-[#3A1A26] focus:outline-none focus:border-[#54243F]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#F5DCE5] text-xs font-semibold text-[#6E4755] hover:bg-[#FFF9F7] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF2E63] hover:bg-[#e02454] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Bloquer ce numéro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
