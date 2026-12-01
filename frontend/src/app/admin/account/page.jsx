'use client';

import React, { useState, useEffect } from 'react';
import { adminService } from '../../../services/api';
import {
  UserCog,
  KeyRound,
  ShieldCheck,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Power,
} from 'lucide-react';

export default function AdminAccountPage() {
  const [me, setMe] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [profileForm, setProfileForm] = useState({
    full_name: '',
    username: '',
    email: '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newAdmin, setNewAdmin] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    role: 'super_admin',
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 4500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const meRes = await adminService.getMe();
      const current = meRes.data?.admin;
      if (current) {
        setMe(current);
        setProfileForm((prev) => ({
          ...prev,
          full_name: current.full_name || '',
          username: current.username || '',
          email: current.email || '',
        }));
        if (current.userType === 'admin') {
          const adminsRes = await adminService.getAdminAccounts();
          setAdmins(adminsRes.data?.data || []);
        }
      }
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Erreur lors du chargement du compte');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.new_password && profileForm.new_password !== profileForm.confirm_password) {
      showNotice('error', 'Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await adminService.updateMyProfile({
        full_name: profileForm.full_name,
        username: profileForm.username,
        email: profileForm.email,
        current_password: profileForm.current_password,
        new_password: profileForm.new_password,
      });
      if (res.data?.admin) {
        setMe(res.data.admin);
      }
      setProfileForm((prev) => ({
        ...prev,
        current_password: '',
        new_password: '',
        confirm_password: '',
      }));
      showNotice('success', res.data?.message || 'Profil mis à jour avec succès');
      if (me?.userType === 'admin') {
        const adminsRes = await adminService.getAdminAccounts();
        setAdmins(adminsRes.data?.data || []);
      }
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Impossible de mettre à jour le profil');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      await adminService.createAdminAccount(newAdmin);
      showNotice('success', 'Compte administrateur créé avec succès');
      setNewAdmin({ full_name: '', username: '', email: '', password: '', role: 'super_admin' });
      setCreateModalOpen(false);
      loadData();
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Erreur lors de la création');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleActive = async (adm) => {
    try {
      await adminService.updateAdminAccount(adm.id, { is_active: !adm.is_active });
      showNotice('success', `Compte ${adm.email} ${!adm.is_active ? 'activé' : 'désactivé'}`);
      loadData();
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Impossible de modifier ce compte');
    }
  };

  const handleResetPassword = async (adm) => {
    const pw = window.prompt(`Nouveau mot de passe pour ${adm.email} (min. 6 caractères) :`);
    if (!pw) return;
    if (pw.length < 6) {
      showNotice('error', 'Mot de passe trop court (min. 6 caractères)');
      return;
    }
    try {
      await adminService.updateAdminAccount(adm.id, { new_password: pw });
      showNotice('success', `Mot de passe mis à jour pour ${adm.email}`);
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Erreur lors de la réinitialisation');
    }
  };

  const handleDeleteAdmin = async (adm) => {
    if (!window.confirm(`Supprimer définitivement le compte administrateur ${adm.email} ?`)) return;
    try {
      await adminService.deleteAdminAccount(adm.id);
      showNotice('success', 'Compte administrateur supprimé');
      loadData();
    } catch (err) {
      showNotice('error', err.response?.data?.message || 'Impossible de supprimer ce compte');
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[#54243F]">
        <Loader2 className="w-7 h-7 animate-spin mb-2" />
        <span className="text-xs font-semibold">Chargement de votre compte...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F] flex items-center gap-2.5">
          <UserCog className="w-6 h-6 text-[#FF2E63]" />
          Gestion du Compte Administrateur
        </h1>
        <p className="text-xs text-[#6f6877] mt-1">
          Modifiez vos informations personnelles, votre mot de passe et gérez les comptes administrateurs.
        </p>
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

      {/* My Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-center justify-between border-b border-[#F5DCE5] pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#54243F]" />
            <div>
              <h2 className="text-base font-bold text-[#54243F]">Mon Profil & Sécurité</h2>
              <p className="text-[11px] text-[#6f6877]">
                Connecté en tant que <strong>{me?.role || me?.userType}</strong> ({me?.email})
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold text-[#54243F] mb-1">Nom Complet *</label>
            <input
              type="text"
              required
              value={profileForm.full_name}
              onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
          </div>
          <div>
            <label className="block font-bold text-[#54243F] mb-1">Nom d&apos;utilisateur *</label>
            <input
              type="text"
              required
              value={profileForm.username}
              onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
          </div>
          <div>
            <label className="block font-bold text-[#54243F] mb-1">Email *</label>
            <input
              type="email"
              required
              value={profileForm.email}
              onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-[#FFF9F7]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#F5DCE5] space-y-3">
          <p className="text-xs font-bold text-[#54243F] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#FF2E63]" />
            Changer le mot de passe (laisser vide pour ne pas modifier)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#6f6877] mb-1">Mot de passe actuel</label>
              <input
                type="password"
                value={profileForm.current_password}
                onChange={(e) => setProfileForm({ ...profileForm, current_password: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6f6877] mb-1">Nouveau mot de passe</label>
              <input
                type="password"
                value={profileForm.new_password}
                onChange={(e) => setProfileForm({ ...profileForm, new_password: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6f6877] mb-1">Confirmer nouveau mot de passe</label>
              <input
                type="password"
                value={profileForm.confirm_password}
                onChange={(e) => setProfileForm({ ...profileForm, confirm_password: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 rounded-xl bg-[#54243F] hover:bg-[#431a32] text-white text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? 'Enregistrement...' : 'Enregistrer mon profil'}
          </button>
        </div>
      </form>

      {/* Admin Accounts Section (Super-Admin only) */}
      {me?.userType === 'admin' && (
        <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-[#F5DCE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFF9F7]">
            <div>
              <h2 className="text-base font-bold text-[#54243F]">Comptes Administrateurs</h2>
              <p className="text-[11px] text-[#6f6877]">
                Créez ou gérez les comptes ayant accès complet à l&apos;administration.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF2E63] hover:bg-[#e02454] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nouvel Administrateur
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] border-b border-[#F5DCE5] text-[#54243F] uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-4">Nom</th>
                  <th className="p-4">Identifiant</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Rôle</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {admins.map((adm) => (
                  <tr key={adm.id} className="hover:bg-[#FFF9F7]/50">
                    <td className="p-4 font-bold text-[#54243F]">
                      {adm.full_name}
                      {adm.id === me.id && (
                        <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-[#FCE8EF] text-[#54243F]">
                          Vous
                        </span>
                      )}
                    </td>
                    <td className="p-4 font-mono text-[#6f6877]">{adm.username}</td>
                    <td className="p-4 text-[#343039]">{adm.email}</td>
                    <td className="p-4 uppercase text-[10px] font-bold text-[#54243F]">{adm.role}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          adm.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {adm.is_active ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResetPassword(adm)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E9A5BE] text-[#54243F] hover:bg-[#FCE8EF] text-[11px] font-semibold cursor-pointer"
                        >
                          Mot de passe
                        </button>
                        {adm.id !== me.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(adm)}
                              className="p-1.5 rounded-lg border border-gray-200 text-[#6f6877] hover:bg-gray-100 cursor-pointer"
                              title={adm.is_active ? 'Désactiver' : 'Activer'}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(adm)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#F5DCE5] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F5DCE5] flex items-center justify-between bg-[#FFF9F7]">
              <h3 className="text-base font-bold text-[#54243F]">Nouvel Administrateur</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-[#6E4755] hover:bg-[#FCE8EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Nom Complet *</label>
                <input
                  type="text"
                  required
                  value={newAdmin.full_name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, full_name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Nom d&apos;utilisateur *</label>
                <input
                  type="text"
                  required
                  value={newAdmin.username}
                  onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#54243F] mb-1">Mot de passe *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E9A5BE]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#F5DCE5] font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creatingAdmin}
                  className="px-4 py-2 rounded-xl bg-[#FF2E63] text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  {creatingAdmin ? 'Création...' : 'Créer le compte'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
