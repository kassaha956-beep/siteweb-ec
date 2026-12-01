'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, User, AlertCircle, Sparkles, ArrowRight } from 'lucide-react';
import { useAdminAuth } from '../../../context/AdminAuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import LanguageSwitcher from '../../../components/LanguageSwitcher';

export default function AdminLoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { login } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email, password);
      router.push('/admin');
    } catch (err) {
      console.error(err);
      if (!err.response) {
        setError(t('admin.login.networkError'));
      } else {
        setError(
          err.response?.data?.message ||
          t('admin.login.invalidCredentials')
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9F7] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Brand header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-3">
            <LanguageSwitcher />
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#F5DCE5] text-[#54243F] px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#E9A5BE]" />
            <span>{t('admin.login.restricted')}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-widest text-[#54243F]">
            LORA beauty
          </h1>
          <p className="text-xs text-[#6f6877]">
            {t('admin.login.subtitle')}
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-white rounded-[2.5rem] border border-[#F5DCE5] card-shadow p-8 sm:p-10 space-y-6">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-2xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#54243F] mb-1.5 uppercase tracking-wider">
                Email ou nom d&apos;utilisateur
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email ou identifiant"
                  className="w-full pl-10 pr-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                />
                <User className="w-4 h-4 text-[#54243F] absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#54243F] mb-1.5 uppercase tracking-wider">
                {t('admin.login.password')}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 text-xs border border-[#E9A5BE] rounded-xl bg-[#FFF9F7] focus:outline-none focus:border-[#54243F]"
                />
                <Lock className="w-4 h-4 text-[#54243F] absolute left-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#54243F] hover:bg-[#431a32] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50"
            >
              <span>{loading ? t('admin.login.submitting') : t('admin.login.submit')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
