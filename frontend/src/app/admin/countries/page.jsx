'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, X, AlertCircle, Globe } from 'lucide-react';
import { countryService, adminService } from '../../../services/api';

const EMPTY_FORM = {
  name: '',
  code: '',
  flag: '',
  is_active: true,
};

export default function AdminCountriesPage() {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCountries = () => {
    setLoading(true);
    countryService
      .getCountries({ admin: 'true' })
      .then((res) => {
        if (res.data?.data) setCountries(res.data.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCountries();
  }, []);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setCurrentId(null);
    setFormData(EMPTY_FORM);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (c) => {
    setIsEditing(true);
    setCurrentId(c.id);
    setFormData({
      name: c.name || '',
      code: c.code || '',
      flag: c.flag || '',
      is_active: c.is_active === 1 || c.is_active === true,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (isEditing) {
        await adminService.updateCountry(currentId, formData);
      } else {
        await adminService.createCountry(formData);
      }
      setIsModalOpen(false);
      loadCountries();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Erreur lors de l’enregistrement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Supprimer ce pays ? Les produits associés resteront intacts sans pays assigné.')) return;
    try {
      await adminService.deleteCountry(id);
      loadCountries();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Gestion des Pays d’Origine
          </h2>
          <p className="text-xs text-[#6f6877]">
            Ajoutez les pays d’origine de vos produits (ex : Algérie, France, Corée du Sud) pour les filtrer dans la boutique.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter un Pays</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#54243F]">Chargement des pays...</div>
        ) : countries.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6f6877]">Aucun pays enregistré.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold border-b border-[#F5DCE5]">
                <tr>
                  <th className="p-4">Pays</th>
                  <th className="p-4">Code ISO</th>
                  <th className="p-4">Produits</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {countries.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FFF9F7]/40 transition-colors">
                    <td className="p-4 font-serif font-bold text-sm text-[#54243F] flex items-center gap-2">
                      <span className="text-lg">{c.flag || '🏳️'}</span>
                      <span>{c.name}</span>
                    </td>
                    <td className="p-4 font-mono text-[#6f6877]">{c.code || '—'}</td>
                    <td className="p-4 font-semibold text-[#54243F]">{c.products_count || 0} produit(s)</td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          c.is_active === 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {c.is_active === 1 ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="p-1.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id)}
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFF9F7] rounded-[2rem] border border-[#F5DCE5] card-shadow max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#E9A5BE]" />
                <span>{isEditing ? 'Modifier le Pays' : 'Nouveau Pays'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Nom du Pays *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Corée du Sud, France, Algérie..."
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Code ISO</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="Ex: KR, FR, DZ"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Drapeau (Emoji)</label>
                  <input
                    type="text"
                    maxLength={16}
                    placeholder="Ex: 🇰🇷 🇫🇷 🇩🇿"
                    value={formData.flag}
                    onChange={(e) => setFormData({ ...formData, flag: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#54243F]">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded text-[#54243F]"
                />
                <span>Pays actif (affiché dans les filtres)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F5DCE5]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9A5BE] text-[#54243F] font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#54243F] text-white font-bold hover:bg-[#431a32] disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : isEditing ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
