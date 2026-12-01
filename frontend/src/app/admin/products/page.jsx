'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Check,
  X,
  AlertCircle,
  Eye,
  Star,
  Image as ImageIcon,
  Upload,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { productService, categoryService, countryService, adminService, resolveImageUrl } from '../../../services/api';
import { compressImageBeforeUpload, formatBytes } from '../../../utils/imageOptimizer';
import AdminPagination from '../../../components/AdminPagination';
import { useDebounce } from '../../../hooks/useDebounce';

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [allProductsForPack, setAllProductsForPack] = useState([]);
  const [packSearch, setPackSearch] = useState('');
  const debouncedPackSearch = useDebounce(packSearch, 250);
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState(null);
  const [uploadStats, setUploadStats] = useState({});

  // Form Fields
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    country_id: '',
    price: '',
    discount_price: '',
    cost_price: '',
    stock_quantity: '',
    sku: '',
    short_description: '',
    description: '',
    usage_routine: '',
    key_ingredients: '',
    is_active: true,
    is_featured: false,
    is_pack: false,
    pack_items: [],
    images: [''],
    variants: [],
  });

  useEffect(() => {
    productService
      .getProducts({ admin: 'true', limit: 30, search: debouncedPackSearch || undefined })
      .then((res) => {
        if (res.data?.data) setAllProductsForPack(res.data.data);
      })
      .catch(() => {});
  }, [debouncedPackSearch]);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      productService.getProducts({
        admin: 'true',
        page,
        limit,
        search: debouncedSearch,
        category: selectedCategory,
        country: countryFilter || undefined,
        status: statusFilter || undefined,
        stock_status: stockFilter || undefined,
        sort: sortBy,
      }),
      categoryService.getCategories({ admin: 'true' }),
      countryService.getCountries({ admin: 'true' }),
    ])
      .then(([prodRes, catRes, coRes]) => {
        if (prodRes.data && prodRes.data.data) {
          setProducts(prodRes.data.data);
          if (prodRes.data.pagination) setPagination(prodRes.data.pagination);
        }
        if (catRes.data && catRes.data.data) {
          setCategories(catRes.data.data);
        }
        if (coRes.data && coRes.data.data) {
          setCountries(coRes.data.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [debouncedSearch, selectedCategory, countryFilter, statusFilter, stockFilter, sortBy, page, limit]);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setCurrentId(null);
    setFormData({
      name: '',
      category_id: categories.length > 0 ? categories[0].id.toString() : '',
      country_id: '',
      price: '',
      discount_price: '',
      cost_price: '',
      stock_quantity: '20',
      sku: '',
      short_description: '',
      description: '',
      usage_routine: '',
      key_ingredients: '',
      is_active: true,
      is_featured: false,
      is_pack: false,
      pack_items: [],
      images: ['https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80'],
      variants: [],
    });
    setFormError('');
    setFormSuccess('');
    setUploadStats({});
    setPackSearch('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (prod) => {
    setIsEditing(true);
    setCurrentId(prod.id);
    setFormError('');
    setFormSuccess('');
    setUploadStats({});
    setPackSearch('');

    // Fetch full product details including images & variants
    try {
      const res = await productService.getProduct(prod.id, { admin: 'true' });
      const p = res.data.data;
      setFormData({
        name: p.name,
        category_id: p.category_id.toString(),
        country_id: p.country_id ? p.country_id.toString() : '',
        price: p.price,
        discount_price: p.discount_price || '',
        cost_price: p.cost_price || '',
        stock_quantity: p.stock_quantity.toString(),
        sku: p.sku || '',
        short_description: p.short_description || '',
        description: p.description || '',
        usage_routine: p.usage_routine || '',
        key_ingredients: p.key_ingredients || '',
        is_active: p.is_active === 1,
        is_featured: p.is_featured === 1,
        is_pack: p.is_pack === 1,
        pack_items: Array.isArray(p.pack_items)
          ? p.pack_items.map((pi) => ({
              product_id: pi.product_id.toString(),
              name: pi.name || '',
              quantity: pi.quantity || 1,
            }))
          : [],
        images: p.images && p.images.length > 0
          ? p.images.map((img) => img.image_url)
          : [p.primary_image || ''],
        variants: Array.isArray(p.variants)
          ? p.variants.map((v) => ({
              label: v.label,
              sku: v.sku || '',
              price: v.price,
              discount_price: v.discount_price || '',
              stock_quantity: v.stock_quantity,
              is_active: v.is_active !== 0,
            }))
          : [],
      });
      setIsModalOpen(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ou désactiver ce produit ?')) return;
    try {
      const res = await adminService.deleteProduct(id);
      alert(res.data.message || 'Opération réussie.');
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        category_id: parseInt(formData.category_id, 10),
        country_id: formData.country_id ? parseInt(formData.country_id, 10) : null,
        price: parseFloat(formData.price),
        discount_price: formData.discount_price ? parseFloat(formData.discount_price) : null,
        cost_price: formData.cost_price ? parseFloat(formData.cost_price) : 0,
        stock_quantity: parseInt(formData.stock_quantity || 0, 10),
        sku: formData.sku || null,
        short_description: formData.short_description,
        description: formData.description,
        usage_routine: formData.usage_routine,
        key_ingredients: formData.key_ingredients,
        is_active: formData.is_active,
        is_featured: formData.is_featured,
        is_pack: formData.pack_items.length > 0,
        pack_items: formData.pack_items
          .filter((pi) => pi.product_id)
          .map((pi) => ({
            product_id: parseInt(pi.product_id, 10),
            quantity: 1,
          })),
        images: formData.images.filter((img) => img && img.trim() !== ''),
        variants: formData.variants
          .filter((v) => v.label && v.label.trim() !== '' && v.price)
          .map((v) => ({
            label: v.label.trim(),
            sku: v.sku || null,
            price: parseFloat(v.price),
            discount_price: v.discount_price ? parseFloat(v.discount_price) : null,
            stock_quantity: parseInt(v.stock_quantity || 0, 10),
            is_active: v.is_active !== false,
          })),
      };

      if (isEditing) {
        await adminService.updateProduct(currentId, payload);
      } else {
        await adminService.createProduct(payload);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Erreur lors de l\'enregistrement du produit.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddImageField = () => {
    setFormData((prev) => ({ ...prev, images: [...prev.images, ''] }));
  };

  const handleImageChange = (index, val) => {
    const updated = [...formData.images];
    updated[index] = val;
    setFormData((prev) => ({ ...prev, images: updated }));
  };

  const handleRemoveImageField = (index) => {
    const updated = formData.images.filter((_, i) => i !== index);
    setFormData((prev) => ({ ...prev, images: updated.length ? updated : [''] }));
  };

  const handleUploadImage = async (index, file) => {
    if (!file) return;
    setFormError('');
    setUploadingIndex(index);
    try {
      const { file: optimizedFile, originalSize } = await compressImageBeforeUpload(file);
      const fd = new FormData();
      fd.append('image', optimizedFile);
      const res = await adminService.uploadImage(fd);
      if (res.data?.imageUrl) {
        handleImageChange(index, res.data.imageUrl);
        if (res.data.stats) {
          const finalSize = res.data.stats.compressedSize;
          const totalSaved =
            originalSize > 0
              ? Math.max(0, Math.round(((originalSize - finalSize) / originalSize) * 100))
              : res.data.stats.savedPercent || 0;
          setUploadStats((prev) => ({
            ...prev,
            [index]: {
              originalSize,
              compressedSize: finalSize,
              savedPercent: totalSaved,
              width: res.data.stats.width,
              height: res.data.stats.height,
            },
          }));
        }
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Erreur lors du téléversement de l’image.');
    } finally {
      setUploadingIndex(null);
    }
  };

  const handleAddVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          label: '',
          sku: '',
          price: prev.price || '',
          discount_price: prev.discount_price || '',
          stock_quantity: '10',
          is_active: true,
        },
      ],
    }));
  };

  const handleVariantChange = (index, field, value) => {
    const updated = [...formData.variants];
    updated[index] = { ...updated[index], [field]: value };
    setFormData((prev) => ({ ...prev, variants: updated }));
  };

  const handleRemoveVariant = (index) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvContent, setCsvContent] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const handleExportCsv = async () => {
    try {
      const res = await adminService.exportProductsCsv();
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lora-produits-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Erreur lors de l’export CSV');
    }
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvContent(String(ev.target?.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleRunImport = async (e) => {
    e.preventDefault();
    if (!csvContent.trim()) return;
    setImportLoading(true);
    setImportResult(null);
    try {
      const res = await adminService.importProductsCsv({ csv: csvContent });
      setImportResult(res.data);
      fetchData();
    } catch (err) {
      setImportResult({ success: false, message: err.response?.data?.message || 'Erreur lors de l’import CSV' });
    } finally {
      setImportLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Gestion du Catalogue Produits
          </h2>
          <p className="text-xs text-[#6f6877]">
            Ajoutez, modifiez les prix, contrôlez les stocks et mettez en avant vos cosmétiques.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="bg-white border border-[#E9A5BE] text-[#54243F] hover:bg-[#F5DCE5] px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exporter Excel/CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportResult(null);
              setImportModalOpen(true);
            }}
            className="bg-white border border-[#E9A5BE] text-[#54243F] hover:bg-[#F5DCE5] px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Importer CSV</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter un Produit</span>
        </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-[#F5DCE5] card-shadow flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="relative w-full lg:w-72">
          <input
            type="text"
            placeholder="Rechercher par nom, SKU..."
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
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
          >
            <option value="">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.path || (c.parent_name ? `${c.parent_name} › ${c.name}` : c.name)}
              </option>
            ))}
          </select>

          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
          >
            <option value="">Tous pays</option>
            {countries.map((co) => (
              <option key={co.id} value={co.id}>
                {co.flag ? `${co.flag} ` : ''}{co.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
          >
            <option value="">Tous statuts</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
          >
            <option value="">Tout stock</option>
            <option value="in_stock">En stock (&gt;10)</option>
            <option value="low">Stock faible (1–10)</option>
            <option value="out">En rupture (0)</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="text-xs px-3 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] text-[#54243F] focus:outline-none focus:border-[#54243F]"
          >
            <option value="newest">Plus récents</option>
            <option value="stock_asc">Stock croissant</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="name_asc">Nom (A → Z)</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#54243F]">
            Chargement des produits...
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6f6877]">
            Aucun produit trouvé.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold border-b border-[#F5DCE5]">
                <tr>
                  <th className="p-4">Aperçu</th>
                  <th className="p-4">Désignation</th>
                  <th className="p-4">Catégorie</th>
                  <th className="p-4">Prix Vente</th>
                  <th className="p-4">Coût Achat</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {products.map((prod) => {
                  const isDiscounted = prod.discount_price && parseFloat(prod.discount_price) > 0;
                  return (
                    <tr key={prod.id} className="hover:bg-[#FFF9F7]/40 transition-colors">
                      <td className="p-4">
                        <img
                          src={resolveImageUrl(prod.primary_image, 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=150&q=80')}
                          alt={prod.name}
                          className="w-12 h-12 rounded-xl object-cover border border-[#F5DCE5] bg-[#FFF9F7]"
                        />
                      </td>
                      <td className="p-4">
                        <p className="font-serif font-bold text-sm text-[#54243F]">
                          {prod.name}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-[#6f6877] mt-0.5">
                          <span>SKU: {prod.sku || 'N/A'}</span>
                          {prod.is_featured === 1 && (
                            <span className="bg-[#E9A5BE] text-[#54243F] px-1.5 py-0.2 rounded font-bold">
                              Vedette
                            </span>
                          )}
                          {prod.is_pack === 1 && (
                            <span className="bg-[#54243F] text-[#E9A5BE] px-1.5 py-0.2 rounded font-bold">
                              Pack ({prod.pack_items_count || 0})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 font-medium text-[#343039]">
                        {prod.category_name}
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-[#54243F]">
                          {(isDiscounted ? parseFloat(prod.discount_price) : parseFloat(prod.price)).toLocaleString()} DA
                        </span>
                        {isDiscounted && (
                          <span className="block text-[10px] text-[#6f6877] line-through">
                            {parseFloat(prod.price).toLocaleString()} DA
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-[#6f6877]">
                        {parseFloat(prod.cost_price || 0).toLocaleString()} DA
                      </td>
                      <td className="p-4">
                        <span
                          className={`font-bold px-2.5 py-1 rounded-full text-[10px] ${
                            prod.stock_quantity <= 0
                              ? 'bg-red-100 text-red-700'
                              : prod.stock_quantity <= 10
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {prod.stock_quantity} en stock
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            prod.is_active === 1
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {prod.is_active === 1 ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEdit(prod)}
                            className="p-1.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(prod.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <AdminPagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          itemLabel="produits"
        />
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFF9F7] rounded-[2.5rem] border border-[#F5DCE5] card-shadow max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <h3 className="font-serif font-bold text-lg text-[#54243F]">
                {isEditing ? 'Modifier le Produit' : 'Créer un Nouveau Produit'}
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
                <label className="block font-bold text-[#54243F] mb-1">
                  Nom du Produit *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Sérum Botanique Éclat à la Rose"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Catégorie *
                  </label>
                  <select
                    required
                    value={formData.category_id}
                    onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  >
                    <option value="">Sélectionnez</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.path || (c.parent_name ? `${c.parent_name} › ${c.name}` : c.name)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Pays d’origine
                  </label>
                  <select
                    value={formData.country_id}
                    onChange={(e) => setFormData({ ...formData, country_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  >
                    <option value="">-- Non spécifié --</option>
                    {countries.map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.flag ? `${co.flag} ` : ''}{co.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Code SKU / Référence
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: BYD-SRM-001"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Prix de Vente (DA) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="3900"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Prix Remisé (DA)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Optionnel (ex: 3400)"
                    value={formData.discount_price}
                    onChange={(e) => setFormData({ ...formData, discount_price: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Coût d'Achat (DA)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="1800"
                    value={formData.cost_price}
                    onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">
                  Quantité en Stock *
                </label>
                <input
                  type="number"
                  required
                  placeholder="25"
                  value={formData.stock_quantity}
                  onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                />
              </div>

              {/* Images list */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="block font-bold text-[#54243F]">
                    Images du Produit (URLs ou Upload)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddImageField}
                    className="text-[11px] font-bold text-[#54243F] hover:text-[#E9A5BE]"
                  >
                    + Ajouter une image
                  </button>
                </div>
                {formData.images.map((imgUrl, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        placeholder="https://... ou téléverser un fichier ->"
                        value={imgUrl}
                        onChange={(e) => handleImageChange(i, e.target.value)}
                        className="flex-1 px-3 py-2 text-xs border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                      />
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E9A5BE] bg-white hover:bg-[#F5DCE5] text-[11px] font-bold text-[#54243F] shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingIndex === i ? 'Optimisation...' : 'Fichier'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            handleUploadImage(i, file);
                          }}
                        />
                      </label>
                      {imgUrl && (
                        <img src={resolveImageUrl(imgUrl)} alt="" className="w-8 h-8 rounded-lg object-cover border shrink-0" />
                      )}
                      {formData.images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveImageField(i)}
                          className="text-gray-400 hover:text-red-500 p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {uploadStats[i] && (
                      <p className="text-[10px] text-emerald-700 font-medium pl-1">
                        Optimisée en WebP ({uploadStats[i].width}×{uploadStats[i].height}) : {formatBytes(uploadStats[i].originalSize)} → {formatBytes(uploadStats[i].compressedSize)} (-{uploadStats[i].savedPercent}%)
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Pack Product List Selector (by Search) */}
              <div className="space-y-2.5 p-3.5 rounded-2xl border border-[#F5DCE5] bg-white">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block font-bold text-[#54243F]">
                      Pack : Liste des produits inclus (optionnel)
                    </label>
                    <p className="text-[10px] text-[#6f6877]">
                      Recherchez et sélectionnez les produits inclus. Ce pack sera toujours suggéré quand un client consulte l’un de ces produits.
                    </p>
                  </div>
                  {formData.pack_items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, is_pack: false, pack_items: [] }))}
                      className="text-[10px] font-bold text-red-500 hover:underline shrink-0"
                    >
                      Tout retirer ({formData.pack_items.length})
                    </button>
                  )}
                </div>

                {/* Selected Pack Items Chips */}
                {formData.pack_items.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {formData.pack_items.map((pi) => {
                      const matched = allProductsForPack.find(
                        (p) => String(p.id) === String(pi.product_id)
                      );
                      const label = pi.name || matched?.name || `Produit #${pi.product_id}`;
                      return (
                        <span
                          key={pi.product_id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5DCE5] text-[#54243F] text-[11px] font-bold"
                        >
                          <span className="truncate max-w-[180px]">{label}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => {
                                const nextItems = prev.pack_items.filter(
                                  (item) => String(item.product_id) !== String(pi.product_id)
                                );
                                return {
                                  ...prev,
                                  is_pack: nextItems.length > 0,
                                  pack_items: nextItems,
                                };
                              })
                            }
                            className="hover:text-red-600"
                            title="Retirer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Search Input */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Rechercher un produit par nom ou SKU pour l'ajouter au pack..."
                    value={packSearch}
                    onChange={(e) => setPackSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                  />
                  <Search className="w-3.5 h-3.5 text-[#54243F] absolute left-2.5 top-2.5" />
                </div>

                <div className="max-h-40 overflow-y-auto border border-[#F5DCE5] rounded-xl p-2 space-y-1 bg-[#FFF9F7]">
                  {allProductsForPack.filter((p) => p.id !== currentId && p.is_pack !== 1).length === 0 ? (
                    <p className="text-[11px] text-[#6f6877] text-center py-3">
                      Aucun produit trouvé pour « {packSearch} ».
                    </p>
                  ) : (
                    allProductsForPack
                      .filter((p) => p.id !== currentId && p.is_pack !== 1)
                      .map((p) => {
                        const checked = formData.pack_items.some(
                          (pi) => String(pi.product_id) === String(p.id)
                        );
                        return (
                          <label
                            key={p.id}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white cursor-pointer text-xs"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const isChecked = e.target.checked;
                                  setFormData((prev) => {
                                    const nextItems = isChecked
                                      ? [...prev.pack_items, { product_id: String(p.id), name: p.name, quantity: 1 }]
                                      : prev.pack_items.filter(
                                          (pi) => String(pi.product_id) !== String(p.id)
                                        );
                                    return {
                                      ...prev,
                                      is_pack: nextItems.length > 0,
                                      pack_items: nextItems,
                                    };
                                  });
                                }}
                                className="rounded text-[#54243F]"
                              />
                              <span className="truncate font-medium text-[#54243F]">{p.name}</span>
                              {p.sku && (
                                <span className="text-[10px] text-[#6f6877] font-mono shrink-0">
                                  ({p.sku})
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-[#6f6877] shrink-0">
                              {parseFloat(p.discount_price || p.price).toLocaleString()} DA
                            </span>
                          </label>
                        );
                      })
                  )}
                </div>
              </div>

              {/* Variants Section */}
              <div className="space-y-2 p-3.5 rounded-2xl border border-[#F5DCE5] bg-white">
                <div className="flex justify-between items-center">
                  <div>
                    <label className="block font-bold text-[#54243F]">
                      Variantes (Contenance / Teinte)
                    </label>
                    <p className="text-[10px] text-[#6f6877]">
                      Optionnel — ex : 30 ml, 50 ml, Teinte Rosée
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddVariant}
                    className="text-[11px] font-bold text-[#54243F] hover:text-[#E9A5BE]"
                  >
                    + Ajouter une variante
                  </button>
                </div>

                {formData.variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center pt-1">
                    <input
                      type="text"
                      placeholder="Ex: 50 ml"
                      value={v.label}
                      onChange={(e) => handleVariantChange(idx, 'label', e.target.value)}
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-[#E9A5BE] rounded-lg"
                    />
                    <input
                      type="number"
                      placeholder="Prix (DA)"
                      value={v.price}
                      onChange={(e) => handleVariantChange(idx, 'price', e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-[#E9A5BE] rounded-lg"
                    />
                    <input
                      type="number"
                      placeholder="Stock"
                      value={v.stock_quantity}
                      onChange={(e) => handleVariantChange(idx, 'stock_quantity', e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-[#E9A5BE] rounded-lg"
                    />
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        className="text-gray-400 hover:text-red-500 p-1"
                        title="Supprimer variante"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">
                  Brève Description (Accroche)
                </label>
                <input
                  type="text"
                  placeholder="Sérum illuminateur et régénérant anti-âge..."
                  value={formData.short_description}
                  onChange={(e) => setFormData({ ...formData, short_description: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#54243F] mb-1">
                  Description Complète
                </label>
                <textarea
                  rows={3}
                  placeholder="Détails de formulation, bienfaits, conseils..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Comment l&apos;utiliser (Routine Matin / Soir, 1 étape/ligne)
                  </label>
                  <textarea
                    rows={3}
                    placeholder={"Matin : Appliquer 2 gouttes sur peau propre\nSoir : Masser délicatement avant la crème"}
                    value={formData.usage_routine}
                    onChange={(e) => setFormData({ ...formData, usage_routine: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    Ingrédients Clés (séparés par virgule ou ligne)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Acide Hyaluronique, Niacinamide 5%, Vitamine C, Aloe Vera"
                    value={formData.key_ingredients}
                    onChange={(e) => setFormData({ ...formData, key_ingredients: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white focus:outline-none focus:border-[#54243F]"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 text-[#54243F] rounded"
                  />
                  <span className="font-semibold text-[#54243F]">Actif en boutique</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                    className="w-4 h-4 text-[#54243F] rounded"
                  />
                  <span className="font-semibold text-[#54243F]">Produit Vedette (Accueil)</span>
                </label>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 flex justify-end gap-3 border-t border-[#F5DCE5]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-100"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#54243F] hover:bg-[#431a32] text-white font-bold uppercase tracking-wider shadow-md disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : isEditing ? 'Mettre à jour' : 'Créer le produit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 border border-[#F5DCE5] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#F5DCE5] pb-3">
              <h3 className="text-lg font-serif font-bold text-[#54243F] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#FF2E63]" />
                Importation en masse (Excel / CSV)
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6f6877]">
              Colonnes supportées : <code>sku;name;category_name;price;discount_price;cost_price;stock_quantity;is_active;is_featured</code>.
              Si un <strong>SKU</strong> existe déjà, le produit et ses prix/stock sont mis à jour automatiquement.
            </p>
            <form onSubmit={handleRunImport} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Charger un fichier .csv</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="block w-full text-xs text-[#54243F] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#FCE8EF] file:text-[#54243F] file:font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Ou coller le contenu CSV</label>
                <textarea
                  rows={7}
                  value={csvContent}
                  onChange={(e) => setCsvContent(e.target.value)}
                  placeholder={"sku;name;category_name;price;discount_price;cost_price;stock_quantity\nLORA-001;Sérum Éclat;Sérums;3500;2900;1600;40"}
                  className="w-full p-3 border border-[#E9A5BE] rounded-xl font-mono text-[11px]"
                />
              </div>
              {importResult && (
                <div
                  className={`p-3 rounded-xl border ${
                    importResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  <p className="font-bold">{importResult.message}</p>
                  {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
                    <ul className="list-disc list-inside mt-1 text-[11px] max-h-24 overflow-y-auto">
                      {importResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 font-semibold"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={importLoading || !csvContent.trim()}
                  className="px-5 py-2 rounded-xl bg-[#54243F] text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  {importLoading ? 'Importation...' : 'Lancer l’import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
