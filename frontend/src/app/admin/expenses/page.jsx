'use client';

import React, { useState, useEffect, useCallback } from 'react';
import AdminPagination from '../../../components/AdminPagination';
import { adminService } from '../../../services/api';
import { useDebounce } from '../../../hooks/useDebounce';
import {
  Wallet,
  Plus,
  Trash2,
  Search,
  Loader2,
  X,
  Megaphone,
  Package,
  Users,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

const CATEGORY_OPTIONS = [
  { value: 'ads_facebook', label: 'Facebook / Instagram Ads', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'ads_tiktok', label: 'TikTok Ads', badge: 'bg-pink-50 text-pink-700 border-pink-200' },
  { value: 'ads_other', label: 'Autres Publicités', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'packaging', label: 'Emballage & Packaging', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'salaries', label: 'Salaires & Primes', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'rent', label: 'Loyer & Charges fixes', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'other', label: 'Autres Charges', badge: 'bg-gray-100 text-gray-700 border-gray-200' },
];

const getCatMeta = (cat) => CATEGORY_OPTIONS.find((c) => c.value === cat) || CATEGORY_OPTIONS[CATEGORY_OPTIONS.length - 1];

export default function AdminExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ total_expenses: 0, ads_total: 0, other_charges_total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'ads_facebook',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getExpenses({
        page,
        limit,
        search: debouncedSearch || undefined,
        category: categoryFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      const payload = res.data || {};
      setExpenses(payload.data || []);
      if (payload.summary) setSummary(payload.summary);
      if (payload.pagination) {
        setTotal(payload.pagination.total || 0);
        setTotalPages(payload.pagination.totalPages || 1);
      }
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Erreur lors du chargement des charges');
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, dateFrom, dateTo, limit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminService.createExpense(form);
      showNotice('success', 'Charge enregistrée avec succès');
      setShowModal(false);
      setForm({
        title: '',
        category: 'ads_facebook',
        amount: '',
        expense_date: new Date().toISOString().slice(0, 10),
        notes: '',
      });
      loadExpenses();
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Impossible d’enregistrer cette charge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Supprimer la charge "${item.title}" ?`)) return;
    try {
      await adminService.deleteExpense(item.id);
      showNotice('success', 'Charge supprimée');
      loadExpenses();
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Erreur lors de la suppression');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F] flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-[#FF2E63]" />
            Suivi des Charges & Publicités
          </h1>
          <p className="text-xs text-[#6f6877] mt-1">
            Enregistrez vos dépenses Facebook/TikTok Ads, emballages et salaires pour calculer votre bénéfice net réel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF2E63] hover:bg-[#e02454] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Ajouter une charge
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
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-[#54243F]" />
            Total Charges (période)
          </span>
          <p className="text-2xl font-bold text-[#54243F]">
            {parseFloat(summary.total_expenses || 0).toLocaleString()} DA
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-blue-600" />
            Budget Publicités (Ads)
          </span>
          <p className="text-2xl font-bold text-blue-700">
            {parseFloat(summary.ads_total || 0).toLocaleString()} DA
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-amber-600" />
            Emballages, Salaires & Autres
          </span>
          <p className="text-2xl font-bold text-amber-700">
            {parseFloat(summary.other_charges_total || 0).toLocaleString()} DA
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] p-4 card-shadow flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#54243F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par libellé ou note..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9A5BE] bg-[#FFF9F7] text-xs text-[#3A1A26] focus:outline-none focus:border-[#54243F]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="text-xs px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
        >
          <option value="">Toutes catégories</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="text-xs px-3 py-2 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="text-xs px-3 py-2 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-[#9B7280]">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF2E63] mb-2" />
            <span className="text-xs">Chargement des charges...</span>
          </div>
        ) : expenses.length === 0 ? (
          <div className="py-16 text-center text-xs text-[#6f6877]">
            Aucune charge enregistrée pour cette sélection.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFF9F7] border-b border-[#F5DCE5] text-[10px] uppercase tracking-wider text-[#54243F]">
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold">Libellé</th>
                  <th className="px-4 py-3 font-bold">Catégorie</th>
                  <th className="px-4 py-3 font-bold">Montant</th>
                  <th className="px-4 py-3 font-bold">Notes</th>
                  <th className="px-4 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]/70 text-xs">
                {expenses.map((exp) => {
                  const meta = getCatMeta(exp.category);
                  return (
                    <tr key={exp.id} className="hover:bg-[#FFF9F7]/60">
                      <td className="px-4 py-3.5 font-mono text-[#6E4755]">
                        {String(exp.expense_date || '').slice(0, 10)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#3A1A26]">{exp.title}</td>
                      <td className="px-4 py-3.5">
                        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-red-600">
                        -{parseFloat(exp.amount || 0).toLocaleString()} DA
                      </td>
                      <td className="px-4 py-3.5 text-[#6E4755] max-w-xs truncate">
                        {exp.notes || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(exp)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
          itemLabel="charges"
        />
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#F5DCE5] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F5DCE5] flex items-center justify-between bg-[#FFF9F7]">
              <h2 className="text-base font-bold text-[#54243F]">Nouvelle Charge / Publicité</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-[#6E4755] hover:bg-[#FCE8EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#54243F] mb-1">Libellé *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ex: Campagne Facebook Sérum Vitamine C"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#54243F] mb-1">Catégorie *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E9A5BE]"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#54243F] mb-1">Montant (DA) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="5000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9A5BE]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#54243F] mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={form.expense_date}
                  onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#54243F] mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Détails complémentaires..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#F5DCE5] font-semibold text-[#6E4755]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#FF2E63] text-white font-bold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
