'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Eye,
  Trash2,
  X,
  AlertCircle,
  Receipt,
  Printer,
  RefreshCw,
  Users,
  DollarSign,
} from 'lucide-react';
import { adminService, productService, resolveImageUrl } from '../../../services/api';
import AdminPagination from '../../../components/AdminPagination';
import SearchableProductSelect from '../../../components/SearchableProductSelect';
import { useDebounce } from '../../../hooks/useDebounce';

export default function AdminPurchasesPage() {
  const [purchases, setPurchases] = useState([]);
  const [summary, setSummary] = useState(null);
  const [productsList, setProductsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Suppliers & Unpaid Balances
  const [suppliers, setSuppliers] = useState([]);
  const [activeView, setActiveView] = useState('purchases'); // 'purchases' | 'suppliers'
  const [newSupplier, setNewSupplier] = useState({ name: '', phone: '', address: '', notes: '' });
  const [supplierSaving, setSupplierSaving] = useState(false);

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    supplier_id: '',
    supplier_name: '',
    supplier_phone: '',
    purchase_date: new Date().toISOString().slice(0, 10),
    status: 'received',
    paid_amount: '',
    notes: '',
    apply_to_stock: true,
    items: [{ product_id: '', quantity: 10, unit_cost: '' }],
  });

  // Details Modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  const loadSuppliers = () => {
    adminService
      .getSuppliers()
      .then((res) => {
        if (res.data?.data) setSuppliers(res.data.data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    if (!newSupplier.name.trim()) return;
    setSupplierSaving(true);
    try {
      await adminService.createSupplier(newSupplier);
      setNewSupplier({ name: '', phone: '', address: '', notes: '' });
      loadSuppliers();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la création du fournisseur');
    } finally {
      setSupplierSaving(false);
    }
  };

  const handleRecordPayment = async (purchase) => {
    const remaining = Math.max(0, parseFloat(purchase.total_amount || 0) - parseFloat(purchase.paid_amount || 0));
    const input = window.prompt(
      `Reste à payer pour ${purchase.reference} (${purchase.supplier_name}) : ${remaining.toLocaleString()} DA.\nMontant versé (DA) :`,
      String(remaining)
    );
    if (input === null) return;
    const amount = parseFloat(input);
    if (Number.isNaN(amount) || amount <= 0) {
      alert('Montant invalide');
      return;
    }
    try {
      await adminService.updatePurchasePayment(purchase.id, { add_payment: amount });
      loadPurchases();
      loadSuppliers();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors du paiement');
    }
  };

  const loadPurchases = () => {
    setLoading(true);
    adminService
      .getPurchases({
        page,
        limit,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort: sortBy,
      })
      .then((res) => {
        if (res.data?.success) {
          setPurchases(res.data.data || []);
          setSummary(res.data.summary || null);
          if (res.data.pagination) setPagination(res.data.pagination);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    productService
      .getProducts({ admin: 'true', limit: 100 })
      .then((res) => {
        if (res.data?.data) setProductsList(res.data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPurchases();
  }, [debouncedSearch, statusFilter, dateFrom, dateTo, sortBy, page, limit]);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setSortBy('newest');
    setPage(1);
  };

  const handleOpenCreate = () => {
    setFormError('');
    setFormData({
      supplier_name: '',
      supplier_phone: '',
      purchase_date: new Date().toISOString().slice(0, 10),
      status: 'received',
      notes: '',
      apply_to_stock: true,
      items: [{ product_id: '', quantity: 10, unit_cost: '' }],
    });
    setIsCreateOpen(true);
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { product_id: '', quantity: 10, unit_cost: '' }],
    }));
  };

  const handleItemChange = (idx, field, val) => {
    const updated = [...formData.items];
    updated[idx] = { ...updated[idx], [field]: val };
    if (field === 'product_id') {
      const found = productsList.find((p) => String(p.id) === String(val));
      if (found && !updated[idx].unit_cost) {
        updated[idx].unit_cost = found.cost_price || found.price || '';
      }
    }
    setFormData((prev) => ({ ...prev, items: updated }));
  };

  const handleRemoveItemRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, i) => i !== idx) : prev.items,
    }));
  };

  const formTotalAmount = formData.items.reduce(
    (sum, it) => sum + (parseInt(it.quantity || 0, 10) || 0) * (parseFloat(it.unit_cost || 0) || 0),
    0
  );

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const validItems = formData.items.filter((it) => it.product_id && parseInt(it.quantity, 10) > 0);
    if (validItems.length === 0) {
      setFormError('Veuillez sélectionner au moins un produit avec une quantité valide.');
      return;
    }

    setSubmitting(true);
    try {
      await adminService.createPurchase({
        ...formData,
        supplier_id: formData.supplier_id ? parseInt(formData.supplier_id, 10) : null,
        paid_amount: formData.paid_amount !== '' ? parseFloat(formData.paid_amount) : undefined,
        items: validItems.map((it) => ({
          product_id: parseInt(it.product_id, 10),
          quantity: parseInt(it.quantity, 10),
          unit_cost: parseFloat(it.unit_cost || 0),
        })),
      });
      setIsCreateOpen(false);
      loadPurchases();
      loadSuppliers();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Erreur lors de l’enregistrement de l’achat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDetail = async (id) => {
    try {
      const res = await adminService.getPurchase(id);
      if (res.data?.success) {
        setSelectedPurchase(res.data.data);
        setDetailOpen(true);
      }
    } catch (err) {
      alert('Impossible de charger les détails de cet achat.');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Supprimer définitivement cet achat de l’historique ?')) return;
    try {
      await adminService.deletePurchase(id);
      loadPurchases();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  const statusLabels = {
    received: 'Reçu (Stock maj)',
    pending: 'En attente',
    cancelled: 'Annulé',
  };

  const statusColors = {
    received: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Gestion des Achats & Approvisionnements
          </h2>
          <p className="text-xs text-[#6f6877]">
            Enregistrez vos achats fournisseurs, suivez les coûts et mettez automatiquement à jour votre stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-[#F5DCE5] bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveView('purchases')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeView === 'purchases' ? 'bg-[#54243F] text-white' : 'text-[#54243F] hover:bg-[#FFF9F7]'
              }`}
            >
              Achats
            </button>
            <button
              type="button"
              onClick={() => setActiveView('suppliers')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activeView === 'suppliers' ? 'bg-[#54243F] text-white' : 'text-[#54243F] hover:bg-[#FFF9F7]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Fournisseurs & Crédits ({suppliers.length})
            </button>
          </div>
          <button
            onClick={handleOpenCreate}
            className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvel Achat</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow">
          <span className="text-xs text-[#6f6877] font-semibold">Total Achats</span>
          <p className="text-2xl font-bold text-[#54243F] mt-1">{summary?.total_purchases || 0}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow">
          <span className="text-xs text-[#6f6877] font-semibold">Montant Total Achats</span>
          <p className="text-2xl font-bold text-[#54243F] mt-1">
            {parseFloat(summary?.total_spent || 0).toLocaleString()} DA
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow">
          <span className="text-xs text-[#6f6877] font-semibold">Payé aux Fournisseurs</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {parseFloat(summary?.total_paid || 0).toLocaleString()} DA
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow">
          <span className="text-xs text-[#6f6877] font-semibold">Crédit Fournisseurs (Reste)</span>
          <p className="text-2xl font-bold text-red-600 mt-1">
            {parseFloat(summary?.total_unpaid || 0).toLocaleString()} DA
          </p>
        </div>
      </div>

      {activeView === 'suppliers' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateSupplier}
            className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
          >
            <div className="sm:col-span-2">
              <label className="block font-bold text-[#54243F] mb-1">Nouveau Fournisseur *</label>
              <input
                type="text"
                required
                value={newSupplier.name}
                onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                placeholder="Nom du fournisseur / labo"
                className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#54243F] mb-1">Téléphone</label>
              <input
                type="text"
                value={newSupplier.phone}
                onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })}
                placeholder="0550..."
                className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#54243F] mb-1">Adresse</label>
              <input
                type="text"
                value={newSupplier.address}
                onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })}
                placeholder="Alger, Oran..."
                className="w-full px-3 py-2 border border-[#E9A5BE] rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={supplierSaving}
              className="px-4 py-2.5 rounded-xl bg-[#54243F] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {supplierSaving ? 'Ajout...' : '+ Ajouter'}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] border-b border-[#F5DCE5] text-[#54243F] uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-4">Fournisseur</th>
                  <th className="p-4">Téléphone</th>
                  <th className="p-4">Achats</th>
                  <th className="p-4">Total Acheté</th>
                  <th className="p-4">Total Payé</th>
                  <th className="p-4">Crédit Restant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#6f6877]">
                      Aucun fournisseur enregistré.
                    </td>
                  </tr>
                ) : (
                  suppliers.map((sup) => (
                    <tr key={sup.id} className="hover:bg-[#FFF9F7]/40">
                      <td className="p-4 font-bold text-[#54243F]">{sup.name}</td>
                      <td className="p-4 text-[#6f6877]">{sup.phone || '—'}</td>
                      <td className="p-4 font-semibold">{sup.purchases_count || 0}</td>
                      <td className="p-4 font-bold">{parseFloat(sup.total_purchased || 0).toLocaleString()} DA</td>
                      <td className="p-4 font-bold text-emerald-700">{parseFloat(sup.total_paid || 0).toLocaleString()} DA</td>
                      <td className="p-4 font-bold text-red-600">
                        {parseFloat(sup.remaining_balance || 0).toLocaleString()} DA
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Filters Bar */}
      <div className="bg-white p-4 rounded-3xl border border-[#F5DCE5] card-shadow flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="relative w-full lg:w-72">
          <input
            type="text"
            placeholder="Rechercher réf., fournisseur, tél..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
          />
          <Search className="w-4 h-4 text-[#54243F] absolute left-3.5 top-3" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
          >
            <option value="">Tous statuts</option>
            <option value="received">Reçu</option>
            <option value="pending">En attente</option>
            <option value="cancelled">Annulé</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            title="Date début"
            className="text-xs px-2.5 py-2 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            title="Date fin"
            className="text-xs px-2.5 py-2 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
          />

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F]"
          >
            <option value="newest">Plus récents</option>
            <option value="oldest">Plus anciens</option>
            <option value="amount_desc">Montant décroissant</option>
            <option value="amount_asc">Montant croissant</option>
          </select>

          <button
            type="button"
            onClick={handleResetFilters}
            className="p-2.5 border border-[#E9A5BE] rounded-xl text-[#54243F] hover:bg-[#F5DCE5] transition-colors"
            title="Réinitialiser les filtres"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Purchases Table */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#54243F]">Chargement des achats...</div>
        ) : purchases.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6f6877]">
            Aucun achat trouvé.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold border-b border-[#F5DCE5]">
                <tr>
                  <th className="p-4">Référence</th>
                  <th className="p-4">Fournisseur</th>
                  <th className="p-4">Date d’achat</th>
                  <th className="p-4">Articles / Unités</th>
                  <th className="p-4">Montant / Paiement</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FFF9F7]/40 transition-colors">
                    <td className="p-4 font-mono font-bold text-[#54243F]">{p.reference}</td>
                    <td className="p-4">
                      <p className="font-bold text-[#343039]">{p.supplier_name}</p>
                      {p.supplier_phone && (
                        <p className="text-[10px] text-[#6f6877]">{p.supplier_phone}</p>
                      )}
                    </td>
                    <td className="p-4 text-[#6f6877]">
                      {new Date(p.purchase_date).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="p-4 font-semibold text-[#54243F]">
                      {p.items_count} réf. ({p.total_units} unités)
                    </td>
                    <td className="p-4">
                      <p className="font-bold text-sm text-[#54243F]">
                        {parseFloat(p.total_amount).toLocaleString()} DA
                      </p>
                      {parseFloat(p.remaining_balance || 0) > 0 ? (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-bold text-red-600">
                            Crédit : {parseFloat(p.remaining_balance).toLocaleString()} DA
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRecordPayment(p)}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-100 cursor-pointer"
                          >
                            Régler
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-semibold text-emerald-700">Payé intégralement</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          statusColors[p.status] || 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {statusLabels[p.status] || p.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleOpenDetail(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FFF9F7] border border-[#E9A5BE] hover:bg-[#54243F] hover:text-white text-[#54243F] rounded-xl text-[11px] font-bold transition-colors"
                          title="Voir détails"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Détails</span>
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPagination
          page={pagination.page || page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          itemLabel="achats"
        />
      </div>

      {/* Create Purchase Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFF9F7] rounded-[2.5rem] border border-[#F5DCE5] card-shadow max-w-3xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#E9A5BE]" />
                <span>Enregistrer un Nouvel Achat</span>
              </h3>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 text-[#343039] hover:bg-[#F5DCE5] rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {suppliers.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#54243F] mb-1">Sélectionner un fournisseur enregistré (optionnel)</label>
                    <select
                      value={formData.supplier_id}
                      onChange={(e) => {
                        const sid = e.target.value;
                        const found = suppliers.find((s) => String(s.id) === sid);
                        setFormData({
                          ...formData,
                          supplier_id: sid,
                          supplier_name: found ? found.name : formData.supplier_name,
                          supplier_phone: found ? (found.phone || '') : formData.supplier_phone,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                    >
                      <option value="">-- Saisie libre ou choisir un fournisseur --</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {parseFloat(s.remaining_balance || 0) > 0 ? `(Crédit: ${parseFloat(s.remaining_balance).toLocaleString()} DA)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Fournisseur *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Laboratoire Botanique Alger"
                    value={formData.supplier_name}
                    onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Téléphone Fournisseur</label>
                  <input
                    type="text"
                    placeholder="Ex: 0550 12 34 56"
                    value={formData.supplier_phone}
                    onChange={(e) => setFormData({ ...formData, supplier_phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Date d’achat *</label>
                  <input
                    type="date"
                    required
                    value={formData.purchase_date}
                    onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Statut</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F]"
                  >
                    <option value="received">Reçu</option>
                    <option value="pending">En attente</option>
                    <option value="cancelled">Annulé</option>
                  </select>
                </div>
              </div>

              {/* Purchase Items Builder */}
              <div className="p-4 rounded-2xl border border-[#F5DCE5] bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#54243F]">Liste des produits achetés *</span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-[11px] font-bold text-[#54243F] hover:text-[#E9A5BE]"
                  >
                    + Ajouter une ligne
                  </button>
                </div>

                {formData.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-6">
                      <SearchableProductSelect
                        value={item.product_id}
                        selectedLabel={item.product_label || ''}
                        initialProducts={productsList}
                        onSelect={(prod) => {
                          const updated = [...formData.items];
                          updated[idx] = {
                            ...updated[idx],
                            product_id: String(prod.id),
                            product_label: `${prod.name} (Stock: ${prod.stock_quantity})`,
                            unit_cost: updated[idx].unit_cost || prod.cost_price || prod.price || '',
                          };
                          setFormData((prev) => ({ ...prev, items: updated }));
                        }}
                      />
                    </div>
                    <input
                      type="number"
                      min="1"
                      required
                      placeholder="Qté"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      className="sm:col-span-2 px-2.5 py-2 border border-[#E9A5BE] rounded-xl"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      placeholder="Coût U. (DA)"
                      value={item.unit_cost}
                      onChange={(e) => handleItemChange(idx, 'unit_cost', e.target.value)}
                      className="sm:col-span-3 px-2.5 py-2 border border-[#E9A5BE] rounded-xl"
                    />
                    <div className="sm:col-span-1 flex justify-end">
                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="text-gray-400 hover:text-red-500 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-[#F5DCE5] flex flex-col sm:flex-row justify-between sm:items-center gap-2 font-bold text-sm text-[#54243F]">
                  <span>Total Achat : {formTotalAmount.toLocaleString()} DA</span>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="font-semibold">Montant Payé (DA) :</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder={String(formTotalAmount)}
                      value={formData.paid_amount}
                      onChange={(e) => setFormData({ ...formData, paid_amount: e.target.value })}
                      className="w-32 px-2.5 py-1.5 border border-[#E9A5BE] rounded-xl bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">Notes / N° Facture</label>
                <textarea
                  rows={2}
                  placeholder="Observations, numéro de facture fournisseur..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#E9A5BE] rounded-xl bg-white"
                />
              </div>

              {formData.status === 'received' && (
                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#54243F]">
                  <input
                    type="checkbox"
                    checked={formData.apply_to_stock}
                    onChange={(e) => setFormData({ ...formData, apply_to_stock: e.target.checked })}
                    className="rounded text-[#54243F]"
                  />
                  <span>Ajouter automatiquement ces quantités au stock et mettre à jour le coût d’achat</span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F5DCE5]">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E9A5BE] text-[#54243F] font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#54243F] text-white font-bold hover:bg-[#431a32] disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : 'Enregistrer l’Achat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Purchase Details Modal */}
      {detailOpen && selectedPurchase && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFF9F7] rounded-[2.5rem] border border-[#F5DCE5] card-shadow max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#E9A5BE]">Bon d’Achat Fournisseur</span>
                <h3 className="font-serif font-bold text-xl text-[#54243F] font-mono">
                  {selectedPurchase.reference}
                </h3>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl border border-[#E9A5BE] bg-white text-[#54243F] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer</span>
                </button>
                <button
                  onClick={() => setDetailOpen(false)}
                  className="p-1.5 text-[#343039] hover:bg-[#F5DCE5] rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 rounded-2xl border border-[#F5DCE5] text-xs">
              <div>
                <p className="text-[#6f6877]">Fournisseur</p>
                <p className="font-bold text-sm text-[#54243F]">{selectedPurchase.supplier_name}</p>
                {selectedPurchase.supplier_phone && <p>{selectedPurchase.supplier_phone}</p>}
              </div>
              <div className="sm:text-right">
                <p className="text-[#6f6877]">
                  Date : <strong>{new Date(selectedPurchase.purchase_date).toLocaleDateString('fr-FR')}</strong>
                </p>
                <p className="mt-1">
                  Statut :{' '}
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColors[selectedPurchase.status]}`}>
                    {statusLabels[selectedPurchase.status]}
                  </span>
                </p>
              </div>
              {selectedPurchase.notes && (
                <div className="sm:col-span-2 bg-[#FFF9F7] p-2.5 rounded-xl border border-[#F5DCE5] text-[#54243F]">
                  <strong>Notes :</strong> {selectedPurchase.notes}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#F5DCE5] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF9F7] text-[#54243F] font-bold text-[10px] uppercase border-b border-[#F5DCE5]">
                  <tr>
                    <th className="p-3">Produit</th>
                    <th className="p-3 text-center">Qté</th>
                    <th className="p-3 text-right">Coût U.</th>
                    <th className="p-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5DCE5]">
                  {selectedPurchase.items?.map((it) => (
                    <tr key={it.id}>
                      <td className="p-3 flex items-center gap-2.5">
                        {it.image_url && (
                          <img
                            src={resolveImageUrl(it.image_url)}
                            alt={it.product_name}
                            className="w-8 h-8 rounded-lg object-cover border"
                          />
                        )}
                        <div>
                          <p className="font-bold text-[#54243F]">{it.product_name}</p>
                          {it.sku && <p className="text-[10px] text-[#6f6877] font-mono">{it.sku}</p>}
                        </div>
                      </td>
                      <td className="p-3 text-center font-bold">{it.quantity}</td>
                      <td className="p-3 text-right">{parseFloat(it.unit_cost).toLocaleString()} DA</td>
                      <td className="p-3 text-right font-bold text-[#54243F]">
                        {parseFloat(it.total_cost).toLocaleString()} DA
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-4 bg-[#FFF9F7] border-t border-[#F5DCE5] flex justify-between items-center font-bold text-base text-[#54243F]">
                <span>Total Facture Achat</span>
                <span>{parseFloat(selectedPurchase.total_amount).toLocaleString()} DA</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
