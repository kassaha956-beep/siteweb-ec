'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, X, AlertCircle, Upload, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { adminService, resolveImageUrl } from '../../../services/api';
import { compressImageBeforeUpload, formatBytes } from '../../../utils/imageOptimizer';

const EMPTY_FORM = {
  tag: '',
  title: '',
  subtitle: '',
  cta_text: 'Découvrir',
  highlight: '',
  href: '/shop',
  image_url: '',
  display_order: 1,
  is_active: true,
};

export default function AdminBannersPage() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadInfo, setUploadInfo] = useState(null);

  const loadBanners = () => {
    setLoading(true);
    adminService
      .getBanners()
      .then((res) => {
        if (res.data?.data) setBanners(res.data.data);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setCurrentId(null);
    setFormData({
      ...EMPTY_FORM,
      display_order: banners.length + 1,
    });
    setFormError('');
    setUploadInfo(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (banner) => {
    setIsEditing(true);
    setCurrentId(banner.id);
    setFormData({
      tag: banner.tag || '',
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      cta_text: banner.cta_text || 'Découvrir',
      highlight: banner.highlight || '',
      href: banner.href || '/shop',
      image_url: banner.image_url || '',
      display_order: banner.display_order ?? 1,
      is_active: banner.is_active === 1 || banner.is_active === true,
    });
    setFormError('');
    setUploadInfo(null);
    setIsModalOpen(true);
  };

  const handleUploadImage = async (file) => {
    if (!file) return;
    setFormError('');
    setUploading(true);
    try {
      const { file: optimizedFile, originalSize } = await compressImageBeforeUpload(file);
      const fd = new FormData();
      fd.append('image', optimizedFile);
      const res = await adminService.uploadImage(fd);
      if (res.data?.imageUrl) {
        setFormData((prev) => ({ ...prev, image_url: res.data.imageUrl }));
        if (res.data.stats) {
          setUploadInfo({
            originalSize,
            compressedSize: res.data.stats.compressedSize,
            savedPercent:
              originalSize > 0
                ? Math.max(0, Math.round(((originalSize - res.data.stats.compressedSize) / originalSize) * 100))
                : res.data.stats.savedPercent || 0,
          });
        }
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Erreur lors du téléversement de l’image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.image_url.trim()) {
      setFormError('Veuillez ajouter une image (URL ou téléversement).');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        display_order: parseInt(formData.display_order || 0, 10),
      };
      if (isEditing) {
        await adminService.updateBanner(currentId, payload);
      } else {
        await adminService.createBanner(payload);
      }
      setIsModalOpen(false);
      loadBanners();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Erreur lors de l’enregistrement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (banner) => {
    try {
      await adminService.updateBanner(banner.id, {
        tag: banner.tag || '',
        title: banner.title,
        subtitle: banner.subtitle || '',
        cta_text: banner.cta_text || 'Découvrir',
        highlight: banner.highlight || '',
        href: banner.href || '/shop',
        image_url: banner.image_url,
        display_order: banner.display_order ?? 0,
        is_active: banner.is_active !== 1,
      });
      loadBanners();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la mise à jour.');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Supprimer cette bannière de la page d’accueil ?')) return;
    try {
      await adminService.deleteBanner(id);
      loadBanners();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Bannières Page d’Accueil
          </h2>
          <p className="text-xs text-[#6f6877]">
            Gérez les slides du carrousel principal de votre boutique (titre, image, lien et ordre d’affichage).
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter une Bannière</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#54243F]">Chargement des bannières...</div>
        ) : banners.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6f6877]">
            Aucune bannière configurée.
          </div>
        ) : (
          <div className="divide-y divide-[#F5DCE5]">
            {banners.map((b) => (
              <div
                key={b.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-[#FFF9F7]/50 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
                  <span className="w-7 h-7 rounded-full bg-[#F5DCE5] text-[#54243F] font-bold text-xs flex items-center justify-center shrink-0">
                    #{b.display_order}
                  </span>
                  <img
                    src={resolveImageUrl(b.image_url)}
                    alt={b.title}
                    className="w-24 h-16 rounded-xl object-cover border border-[#F5DCE5] bg-[#FFF9F7] shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    {b.tag && (
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-[#F5DCE5] text-[#54243F] px-2 py-0.5 rounded-full">
                        {b.tag}
                      </span>
                    )}
                    <h3 className="font-serif font-bold text-sm text-[#54243F] truncate">
                      {b.title}
                    </h3>
                    {b.subtitle && (
                      <p className="text-xs text-[#6f6877] line-clamp-1">{b.subtitle}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6f6877]">
                      <span>
                        Bouton : <strong className="text-[#54243F]">{b.cta_text}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                        <ExternalLink className="w-3 h-3" /> {b.href}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(b)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                      b.is_active === 1
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-gray-100 text-gray-600 border border-gray-200'
                    }`}
                  >
                    {b.is_active === 1 ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{b.is_active === 1 ? 'Active' : 'Masquée'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(b)}
                    className="p-2 text-[#54243F] hover:bg-[#F5DCE5] rounded-xl transition-colors"
                    title="Modifier"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-xl transition-colors"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFF9F7] rounded-[2.5rem] border border-[#F5DCE5] card-shadow max-w-xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <h3 className="font-serif font-bold text-lg text-[#54243F]">
                {isEditing ? 'Modifier la Bannière' : 'Nouvelle Bannière Accueil'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Badge / Tag</label>
                  <input
                    type="text"
                    placeholder="Ex: Nouvelle Collection"
                    value={formData.tag}
                    onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                    className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Ordre d’affichage</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.display_order}
                    onChange={(e) => setFormData({ ...formData, display_order: e.target.value })}
                    className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">Titre Principal *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Révélez l’Éclat Naturel de Votre Peau"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">Sous-titre</label>
                <textarea
                  rows={2}
                  placeholder="Courte description affichée sous le titre..."
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Texte du Bouton</label>
                  <input
                    type="text"
                    placeholder="Ex: Découvrir la Boutique"
                    value={formData.cta_text}
                    onChange={(e) => setFormData({ ...formData, cta_text: e.target.value })}
                    className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">Lien de destination</label>
                  <input
                    type="text"
                    placeholder="/shop ou /shop?category=..."
                    value={formData.href}
                    onChange={(e) => setFormData({ ...formData, href: e.target.value })}
                    className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">Point fort (badge à côté du bouton)</label>
                <input
                  type="text"
                  placeholder="Ex: Livraison 58 Wilayas • Paiement à la livraison"
                  value={formData.highlight}
                  onChange={(e) => setFormData({ ...formData, highlight: e.target.value })}
                  className="w-full px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-[#54243F]">Image de la Bannière *</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    required
                    placeholder="https://... ou téléverser un fichier ->"
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    className="flex-1 px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-white"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E9A5BE] bg-white hover:bg-[#F5DCE5] font-bold text-[#54243F] shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Optimisation...' : 'Fichier'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleUploadImage(file);
                      }}
                    />
                  </label>
                </div>
                {uploadInfo && (
                  <p className="text-[10px] text-emerald-700 font-medium">
                    Optimisée en WebP : {formatBytes(uploadInfo.originalSize)} → {formatBytes(uploadInfo.compressedSize)} (-{uploadInfo.savedPercent}%)
                  </p>
                )}
                {formData.image_url && (
                  <img
                    src={resolveImageUrl(formData.image_url)}
                    alt="Aperçu"
                    className="w-full h-36 object-cover rounded-2xl border border-[#F5DCE5]"
                  />
                )}
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#54243F]">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded text-[#54243F]"
                />
                <span>Bannière active (visible sur la page d’accueil)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F5DCE5]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E9A5BE] text-[#54243F] font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#54243F] text-white font-bold hover:bg-[#431a32] disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : isEditing ? 'Mettre à jour' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
