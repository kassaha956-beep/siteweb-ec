'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Search,
  Save,
  Globe,
} from 'lucide-react';
import { adminService } from '../../../services/api';

export default function AdminSeoPage() {
  const [settings, setSettings] = useState({
    site_title: '',
    site_description: '',
    site_keywords: '',
    og_image: '',
    google_analytics_id: '',
    facebook_pixel_id: '',
    robots_index: true,
  });
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadAll = () => {
    setLoading(true);
    Promise.all([adminService.getSeoSettings(), adminService.getSeoAudit()])
      .then(([setRes, audRes]) => {
        if (setRes.data?.data) {
          const d = setRes.data.data;
          setSettings({
            site_title: d.site_title || '',
            site_description: d.site_description || '',
            site_keywords: d.site_keywords || '',
            og_image: d.og_image || '',
            google_analytics_id: d.google_analytics_id || '',
            facebook_pixel_id: d.facebook_pixel_id || '',
            robots_index: d.robots_index !== 0,
          });
        }
        if (audRes.data?.audit) {
          setAudit(audRes.data.audit);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      await adminService.updateSeoSettings(settings);
      setFeedback('Paramètres SEO enregistrés avec succès.');
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs text-[#54243F]">
        Analyse SEO en cours...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Outils SEO & Référencement Google
          </h2>
          <p className="text-xs text-[#6f6877]">
            Optimisez votre visibilité sur Google, prévisualisez vos résultats et auditez votre catalogue.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl border border-[#E9A5BE] bg-white text-[#54243F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F5DCE5]"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>sitemap.xml</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl border border-[#E9A5BE] bg-white text-[#54243F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F5DCE5]"
          >
            <span>robots.txt</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* SEO Health Score + Google Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-3xl border border-[#F5DCE5] card-shadow p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6f6877]">
              Score Santé SEO
            </span>
            <Sparkles className="w-5 h-5 text-[#E9A5BE]" />
          </div>
          <div>
            <p
              className={`text-4xl font-bold ${
                (audit?.score || 0) >= 80
                  ? 'text-emerald-600'
                  : (audit?.score || 0) >= 50
                  ? 'text-amber-600'
                  : 'text-red-600'
              }`}
            >
              {audit?.score ?? 100}%
            </p>
            <p className="text-xs text-[#6f6877] mt-1">
              {audit?.total_active_products || 0} produit(s) actif(s) analysé(s) ·{' '}
              <strong>{audit?.issues_count || 0}</strong> à améliorer
            </p>
          </div>
          <div className="w-full h-2.5 bg-[#FFF9F7] border border-[#F5DCE5] rounded-full overflow-hidden">
            <div
              style={{ width: `${audit?.score ?? 100}%` }}
              className="h-full bg-[#54243F] rounded-full transition-all"
            />
          </div>
        </div>

        {/* Live Google Snippet Preview */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-[#F5DCE5] card-shadow p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6f6877]">
            <Search className="w-4 h-4 text-[#E9A5BE]" />
            <span>Aperçu dans Google Search</span>
          </div>
          <div className="p-4 rounded-2xl bg-[#FFF9F7] border border-[#F5DCE5] space-y-1">
            <p className="text-[11px] text-emerald-700 font-mono">https://lorabeauty.dz</p>
            <h3 className="text-base sm:text-lg font-semibold text-blue-700 hover:underline line-clamp-1">
              {settings.site_title || 'LORA beauty | Maison de Beauté & Soins Botaniques'}
            </h3>
            <p className="text-xs text-[#343039] line-clamp-2 leading-relaxed">
              {settings.site_description || 'Boutique en ligne officielle LORA beauty...'}
            </p>
          </div>
        </div>
      </div>

      {/* Global SEO Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-5 text-xs"
      >
        <h3 className="font-serif font-bold text-lg text-[#54243F] pb-3 border-b border-[#F5DCE5]">
          Paramètres SEO Globaux & Tracking
        </h3>

        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block font-bold text-[#54243F] mb-1">
              Titre SEO du Site (Meta Title) *
            </label>
            <input
              type="text"
              required
              maxLength={255}
              value={settings.site_title}
              onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
            <p className="text-[10px] text-[#6f6877] mt-1">
              Recommandé : 50–60 caractères ({settings.site_title.length} actuellement)
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-[#54243F] mb-1">
              Meta Description *
            </label>
            <textarea
              rows={2}
              required
              maxLength={500}
              value={settings.site_description}
              onChange={(e) => setSettings({ ...settings, site_description: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
            <p className="text-[10px] text-[#6f6877] mt-1">
              Recommandé : 120–160 caractères ({settings.site_description.length} actuellement)
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-[#54243F] mb-1">
              Mots-clés SEO (séparés par des virgules)
            </label>
            <input
              type="text"
              value={settings.site_keywords}
              onChange={(e) => setSettings({ ...settings, site_keywords: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
          </div>

          <div>
            <label className="block font-bold text-[#54243F] mb-1">
              Google Analytics 4 ID (GA4)
            </label>
            <input
              type="text"
              placeholder="Ex: G-XXXXXXXXXX"
              value={settings.google_analytics_id}
              onChange={(e) => setSettings({ ...settings, google_analytics_id: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-[#54243F] mb-1">
              Meta / Facebook Pixel ID
            </label>
            <input
              type="text"
              placeholder="Ex: 123456789012345"
              value={settings.facebook_pixel_id}
              onChange={(e) => setSettings({ ...settings, facebook_pixel_id: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] font-mono"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#54243F]">
          <input
            type="checkbox"
            checked={settings.robots_index}
            onChange={(e) => setSettings({ ...settings, robots_index: e.target.checked })}
            className="rounded text-[#54243F]"
          />
          <span>Autoriser l’indexation par les moteurs de recherche (Google, Bing)</span>
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-[#54243F] hover:bg-[#431a32] text-white px-6 py-3 rounded-2xl font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-md disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer les paramètres SEO'}</span>
          </button>
        </div>
      </form>

      {/* Product SEO Audit List */}
      <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <span>Audit SEO des Produits</span>
          </h3>
          <Link href="/admin/products" className="text-xs font-bold text-[#54243F] hover:underline">
            Modifier les produits →
          </Link>
        </div>

        {!audit?.issues || audit.issues.length === 0 ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center">
            Excellent ! Tous vos produits actifs disposent d’une image et d’une description SEO suffisante.
          </div>
        ) : (
          <div className="divide-y divide-[#F5DCE5]">
            {audit.issues.map((item) => (
              <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-[#54243F]">{item.name}</p>
                  <p className="text-[10px] text-[#6f6877] font-mono">/product/{item.slug || item.id}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.missing_image && (
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold">
                      Image manquante
                    </span>
                  )}
                  {item.missing_description && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                      Description trop courte (&lt; 20 car.)
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
