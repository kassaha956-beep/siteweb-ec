'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Users, Plus, Edit, Trash2, X, AlertCircle, Shield, Check, Activity } from 'lucide-react';
import { adminService } from '../../../services/api';
import { useLanguage } from '../../../context/LanguageContext';

export default function AdminWorkersPage() {
  const { t, lang } = useLanguage();
  const [workers, setWorkers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('team');
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    full_name: '',
    role_id: '',
    role: 'operator',
    is_active: true,
    permission_ids: [],
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([
      adminService.getWorkers(),
      adminService.getWorkerMeta(),
      adminService.getActivityLogs({ limit: 80 }).catch(() => ({ data: { data: [] } })),
    ])
      .then(([workersRes, metaRes, logsRes]) => {
        if (workersRes.data && workersRes.data.data) {
          setWorkers(workersRes.data.data);
        }
        if (metaRes.data && metaRes.data.data) {
          setRoles(metaRes.data.data.roles || []);
          setPermissions(metaRes.data.data.permissions || []);
          setRolePermissions(metaRes.data.data.rolePermissions || []);
        }
        if (logsRes.data && logsRes.data.data) {
          setActivityLogs(logsRes.data.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const permissionsByModule = useMemo(() => {
    const groups = {};
    for (const perm of permissions) {
      if (!groups[perm.module]) groups[perm.module] = [];
      groups[perm.module].push(perm);
    }
    return groups;
  }, [permissions]);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setCurrentId(null);
    setFormData({
      username: '',
      email: '',
      password: '',
      full_name: '',
      role_id: '',
      role: 'operator',
      is_active: true,
      permission_ids: [],
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (worker) => {
    setIsEditing(true);
    setCurrentId(worker.id);
    setFormData({
      username: worker.username || '',
      email: worker.email || '',
      password: '',
      full_name: worker.full_name || '',
      role_id: worker.role_id ? String(worker.role_id) : '',
      role: worker.role || 'operator',
      is_active: worker.is_active === 1 || worker.is_active === true,
      permission_ids: Array.isArray(worker.permission_ids) ? worker.permission_ids : [],
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleRoleChange = (roleIdStr) => {
    const nextRoleId = roleIdStr ? parseInt(roleIdStr, 10) : null;
    let nextPermIds = formData.permission_ids;

    if (nextRoleId) {
      const presetPerms = rolePermissions
        .filter((rp) => rp.role_id === nextRoleId)
        .map((rp) => rp.permission_id);
      if (presetPerms.length > 0) {
        nextPermIds = presetPerms;
      }
    }

    setFormData((prev) => ({
      ...prev,
      role_id: roleIdStr,
      permission_ids: nextPermIds,
    }));
  };

  const togglePermission = (permId) => {
    setFormData((prev) => {
      const exists = prev.permission_ids.includes(permId);
      return {
        ...prev,
        permission_ids: exists
          ? prev.permission_ids.filter((id) => id !== permId)
          : [...prev.permission_ids, permId],
      };
    });
  };

  const toggleModulePermissions = (modulePerms) => {
    const moduleIds = modulePerms.map((p) => p.id);
    const allSelected = moduleIds.every((id) => formData.permission_ids.includes(id));

    setFormData((prev) => {
      if (allSelected) {
        return {
          ...prev,
          permission_ids: prev.permission_ids.filter((id) => !moduleIds.includes(id)),
        };
      }
      return {
        ...prev,
        permission_ids: Array.from(new Set([...prev.permission_ids, ...moduleIds])),
      };
    });
  };

  const handleDelete = async (id) => {
    if (!confirm(t('admin.workers.confirmDelete'))) return;
    try {
      await adminService.deleteWorker(id);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || t('admin.workers.deleteError'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const payload = {
        username: formData.username.trim(),
        email: formData.email.trim(),
        full_name: formData.full_name.trim(),
        role_id: formData.role_id ? parseInt(formData.role_id, 10) : null,
        role: formData.role,
        is_active: formData.is_active,
        permission_ids: formData.permission_ids,
      };

      if (!isEditing || formData.password.trim()) {
        payload.password = formData.password;
      }

      if (isEditing) {
        await adminService.updateWorker(currentId, payload);
      } else {
        await adminService.createWorker(payload);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || t('admin.workers.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  const dateLocale = lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-US' : 'fr-FR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F] flex items-center gap-2.5">
            <Users className="w-7 h-7 text-[#E9A5BE]" />
            <span>{t('admin.workers.title')}</span>
          </h2>
          <p className="text-xs text-[#6f6877] mt-1">
            {t('admin.workers.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-[#F5DCE5] bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                activeTab === 'team' ? 'bg-[#54243F] text-white' : 'text-[#54243F] hover:bg-[#FFF9F7]'
              }`}
            >
              Équipe ({workers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'audit' ? 'bg-[#54243F] text-white' : 'text-[#54243F] hover:bg-[#FFF9F7]'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Journal d’activité ({activityLogs.length})</span>
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="bg-[#54243F] hover:bg-[#431a32] text-white px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{t('admin.workers.createBtn')}</span>
          </button>
        </div>
      </div>

      {activeTab === 'audit' ? (
        <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
          {activityLogs.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#6f6877]">
              Aucune action enregistrée dans le journal d’activité pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold border-b border-[#F5DCE5]">
                  <tr>
                    <th className="p-4 text-start">Acteur</th>
                    <th className="p-4 text-start">Action</th>
                    <th className="p-4 text-start">Détails</th>
                    <th className="p-4 text-start">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5DCE5]">
                  {activityLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FFF9F7]/40 transition-colors">
                      <td className="p-4 font-bold text-[#54243F]">
                        {log.actor_name}
                        <span className="ml-2 text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#F5DCE5] text-[#54243F]">
                          {log.actor_type}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-[11px] text-[#343039]">{log.action}</td>
                      <td className="p-4 text-[#343039]">{log.details || '-'}</td>
                      <td className="p-4 text-[#6f6877] whitespace-nowrap">
                        {log.created_at ? new Date(log.created_at).toLocaleString(dateLocale) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
      <div className="bg-white rounded-3xl border border-[#F5DCE5] card-shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#54243F]">
            {t('admin.workers.loading')}
          </div>
        ) : workers.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6f6877]">
            {t('admin.workers.empty')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold border-b border-[#F5DCE5]">
                <tr>
                  <th className="p-4 text-start">{t('admin.workers.colFullName')}</th>
                  <th className="p-4 text-start">{t('admin.workers.colEmail')}</th>
                  <th className="p-4 text-start">{t('admin.workers.colRole')}</th>
                  <th className="p-4 text-start">{t('admin.workers.colPrivileges')}</th>
                  <th className="p-4 text-start">{t('admin.workers.colStatus')}</th>
                  <th className="p-4 text-start">{t('admin.workers.colCreatedAt')}</th>
                  <th className="p-4 text-end">{t('admin.workers.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {workers.map((w) => (
                  <tr key={w.id} className="hover:bg-[#FFF9F7]/40 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-[#54243F]">{w.full_name}</div>
                      <div className="font-mono text-[11px] text-[#6f6877]">@{w.username}</div>
                    </td>
                    <td className="p-4 text-[#343039]">
                      {w.email}
                    </td>
                    <td className="p-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F5DCE5] text-[#54243F] border border-[#E9A5BE]">
                        {w.role_name || t(`admin.workers.roles.${w.role}`)}
                      </span>
                    </td>
                    <td className="p-4">
                      {w.permissions && w.permissions.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Shield className="w-3 h-3" />
                            {t('admin.workers.privilegesCount', { count: w.permissions.length })}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#6f6877] italic">
                          {t('admin.workers.noPrivileges')}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          w.is_active === 1
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {w.is_active === 1 ? t('admin.workers.statusActive') : t('admin.workers.statusInactive')}
                      </span>
                    </td>
                    <td className="p-4 text-[#6f6877]">
                      {w.created_at ? new Date(w.created_at).toLocaleDateString(dateLocale) : '-'}
                    </td>
                    <td className="p-4 text-end">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(w)}
                          className="p-1.5 text-[#54243F] hover:bg-[#F5DCE5] rounded-lg transition-colors"
                          title={t('admin.workers.editAction')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(w.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                          title={t('admin.workers.deleteAction')}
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
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#343039]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFF9F7] rounded-[2.5rem] border border-[#F5DCE5] card-shadow max-w-2xl w-full p-6 sm:p-8 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5DCE5]">
              <h3 className="font-serif font-bold text-lg text-[#54243F]">
                {isEditing ? t('admin.workers.modalEditTitle') : t('admin.workers.modalCreateTitle')}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    {t('admin.workers.fullNameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder={t('admin.workers.fullNamePlaceholder')}
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    {t('admin.workers.usernameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    placeholder={t('admin.workers.usernamePlaceholder')}
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white font-mono text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    {t('admin.workers.emailLabel')}
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    placeholder={t('admin.workers.emailPlaceholder')}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#54243F] mb-1">
                    {isEditing ? t('admin.workers.passwordEditLabel') : t('admin.workers.passwordLabel')}
                  </label>
                  <input
                    type="password"
                    required={!isEditing}
                    minLength={isEditing ? 0 : 6}
                    placeholder={t('admin.workers.passwordPlaceholder')}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#54243F] mb-1">
                    {t('admin.workers.roleLabel')}
                  </label>
                  <select
                    value={formData.role_id}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#E9A5BE] rounded-xl bg-white text-[#54243F] focus:outline-none focus:border-[#54243F]"
                  >
                    <option value="">{t('admin.workers.noRolePreset')}</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.description ? `— ${r.description}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Privileges / Permissions Matrix */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 font-bold text-[#54243F]">
                  <Shield className="w-4 h-4 text-[#E9A5BE]" />
                  <span>{t('admin.workers.privilegesLabel')}</span>
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {Object.entries(permissionsByModule).map(([moduleName, modulePerms]) => {
                    const allSelected = modulePerms.every((p) => formData.permission_ids.includes(p.id));
                    return (
                      <div
                        key={moduleName}
                        className="bg-white rounded-2xl border border-[#F5DCE5] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between border-b border-[#F5DCE5]/70 pb-2">
                          <span className="font-bold text-[#54243F] text-xs">
                            {t(`admin.workers.modules.${moduleName}`) !== `admin.workers.modules.${moduleName}`
                              ? t(`admin.workers.modules.${moduleName}`)
                              : moduleName}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleModulePermissions(modulePerms)}
                            className="text-[11px] font-semibold text-[#54243F] hover:text-[#E9A5BE] transition-colors"
                          >
                            {allSelected ? t('admin.workers.unselectAll') : t('admin.workers.selectAll')}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {modulePerms.map((perm) => {
                            const checked = formData.permission_ids.includes(perm.id);
                            return (
                              <label
                                key={perm.id}
                                className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-all ${
                                  checked
                                    ? 'bg-[#F5DCE5]/50 border-[#54243F] text-[#54243F]'
                                    : 'bg-[#FFF9F7] border-[#F5DCE5] text-[#343039] hover:border-[#E9A5BE]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(perm.id)}
                                  className="sr-only"
                                />
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                    checked
                                      ? 'bg-[#54243F] border-[#54243F] text-white'
                                      : 'bg-white border-[#E9A5BE]'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" />}
                                </span>
                                <span className="text-[11px] font-medium">
                                  {perm.description || `${perm.module}:${perm.action}`}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-[#E9A5BE] text-[#54243F] focus:ring-[#54243F] w-4 h-4"
                />
                <span className="font-semibold text-[#54243F]">{t('admin.workers.activeLabel')}</span>
              </label>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 rounded-xl border border-[#E9A5BE] text-[#54243F] font-bold hover:bg-[#F5DCE5] transition-colors"
                >
                  {t('admin.workers.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-[#54243F] hover:bg-[#431a32] text-white font-bold shadow-md transition-all disabled:opacity-50"
                >
                  {submitting ? t('admin.workers.saving') : t('admin.workers.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
