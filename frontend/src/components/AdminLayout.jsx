'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  FolderTree,
  ClipboardList,
  Boxes,
  Truck,
  Tag,
  BarChart3,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Bell,
  CheckCheck,
  Users,
  Image as ImageIcon,
  Globe,
  Receipt,
  Sparkles,
  ShieldAlert,
  Wallet,
  UserCog,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLanguage } from '../context/LanguageContext';
import { adminService, API_BASE_URL } from '../services/api';
import LanguageSwitcher from './LanguageSwitcher';

export default function AdminLayout({ children }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const { admin, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [liveToast, setLiveToast] = useState(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!admin || pathname === '/admin/login') return;

    let isMounted = true;
    let pollTimer = null;
    let lastTopId = 0;

    const fetchNotifications = (showToastOnNew = false) => {
      adminService
        .getNotifications(20)
        .then((res) => {
          if (!isMounted || !res.data?.success) return;
          const list = res.data.data || [];
          if (showToastOnNew && lastTopId > 0 && list.length > 0 && list[0].id > lastTopId) {
            setLiveToast(list[0]);
            window.dispatchEvent(new CustomEvent('biyodo:new-order', { detail: list[0] }));
            setTimeout(() => {
              if (isMounted) setLiveToast(null);
            }, 6000);
          }
          if (list.length > 0) {
            lastTopId = Math.max(lastTopId, list[0].id);
          }
          setNotifications(list);
          setUnreadCount(Number(res.data.unread_count || 0));
        })
        .catch(() => {});
    };

    fetchNotifications(false);

    const startPollingFallback = () => {
      if (pollTimer || !isMounted) return;
      pollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          fetchNotifications(true);
        }
      }, 15000);
    };

    const token =
      typeof window !== 'undefined' ? localStorage.getItem('biyodo_admin_token') : null;
    const streamUrl = token
      ? `${API_BASE_URL}/admin/notifications/stream?token=${encodeURIComponent(token)}`
      : `${API_BASE_URL}/admin/notifications/stream`;

    let eventSource = null;
    try {
      eventSource = new EventSource(streamUrl, { withCredentials: true });
      eventSource.addEventListener('new_order_notification', (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (!isMounted) return;
          const incoming = Array.isArray(payload.notifications) ? payload.notifications : [];
          if (incoming.length > 0) {
            lastTopId = Math.max(lastTopId, incoming[incoming.length - 1].id || 0);
            setNotifications((prev) => {
              const existingIds = new Set(prev.map((n) => n.id));
              const fresh = incoming.filter((n) => !existingIds.has(n.id));
              return [...fresh.reverse(), ...prev].slice(0, 25);
            });
            setUnreadCount(Number(payload.unread_count || 0));
            setLiveToast(incoming[incoming.length - 1]);
            window.dispatchEvent(new CustomEvent('biyodo:new-order', { detail: incoming[incoming.length - 1] }));
            setTimeout(() => {
              if (isMounted) setLiveToast(null);
            }, 6000);
          }
        } catch {}
      });
      eventSource.onerror = () => {
        // Shared hosting without Nginx often closes/buffers SSE; fall back to polling
        if (eventSource && eventSource.readyState === EventSource.CLOSED) {
          startPollingFallback();
        }
      };
    } catch {
      startPollingFallback();
    }

    return () => {
      isMounted = false;
      if (eventSource) eventSource.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [admin, pathname]);

  const handleMarkAsRead = async (notif) => {
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: 1 } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      adminService.markNotificationRead(notif.id).catch(() => {});
    }
    setNotifOpen(false);
    const userPerms = admin?.permissions || ['*'];
    if (notif?.notif_type === 'low_stock') {
      if (userPerms.includes('*') || userPerms.includes('PRODUCTS:view')) {
        router.push('/admin/inventory');
      }
      return;
    }
    const canViewOrders = userPerms.includes('*') || userPerms.includes('ORDERS:view');
    if (canViewOrders) {
      router.push('/admin/orders');
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    setUnreadCount(0);
    adminService.markAllNotificationsRead().catch(() => {});
  };

  // If on login page, render children without sidebar
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  const allNavItems = [
    { label: t('admin.nav.overview'), href: '/admin', icon: LayoutDashboard, perm: null },
    { label: t('admin.nav.orders'), href: '/admin/orders', icon: ClipboardList, perm: 'ORDERS:view' },
    { label: t('admin.nav.products'), href: '/admin/products', icon: ShoppingBag, perm: 'PRODUCTS:view' },
    { label: t('admin.nav.categories'), href: '/admin/categories', icon: FolderTree, perm: 'PRODUCTS:view' },
    { label: 'Pays d’Origine', href: '/admin/countries', icon: Globe, perm: 'PRODUCTS:view' },
    { label: 'Bannières Accueil', href: '/admin/banners', icon: ImageIcon, perm: 'PRODUCTS:view' },
    { label: t('admin.nav.inventory'), href: '/admin/inventory', icon: Boxes, perm: 'PRODUCTS:view' },
    { label: 'Gestion des Achats', href: '/admin/purchases', icon: Receipt, perm: 'PRODUCTS:view' },
    { label: 'Charges & Pubs', href: '/admin/expenses', icon: Wallet, perm: 'ORDERS:view' },
    { label: 'Liste Noire', href: '/admin/blacklist', icon: ShieldAlert, perm: 'ORDERS:view' },
    { label: t('admin.nav.wilayas'), href: '/admin/wilayas', icon: Truck, perm: 'ORDERS:view' },
    { label: t('admin.nav.workers'), href: '/admin/workers', icon: Users, perm: 'EMPLOYEE_MANAGEMENT:view' },
    { label: t('admin.nav.statistics'), href: '/admin/statistics', icon: BarChart3, perm: 'ORDERS:view' },
    { label: 'Outils SEO', href: '/admin/seo', icon: Sparkles, perm: 'PRODUCTS:view' },
    { label: 'Mon Compte', href: '/admin/account', icon: UserCog },
  ];

  const perms = admin?.permissions || ['*'];
  const navItems = allNavItems.filter(
    (item) => !item.perm || perms.includes('*') || perms.includes(item.perm)
  );
  const currentNavItem = allNavItems.find((item) => item.href === pathname);
  const canManageWorkers = perms.includes('*') || perms.includes('EMPLOYEE_MANAGEMENT:view');
  const roleBadgeLabel = admin?.role_name || (admin?.role === 'superadmin' ? 'Super Admin' : admin?.role);

  return (
    <div className="min-h-screen bg-[#FDF7F5] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#343039]/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#54243F] text-white flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand header */}
          <div className="p-6 border-b border-white/10 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2">
              <span className="font-serif text-2xl font-bold tracking-widest text-[#FFF9F7]">
                LORA beauty
              </span>
              <span className="bg-[#E9A5BE] text-[#54243F] text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                Admin
              </span>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-white/70 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1.5 overflow-y-auto max-h-[calc(100vh-220px)]">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E9A5BE] text-[#54243F] shadow-md font-bold'
                      : 'text-[#F5DCE5] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#54243F]' : 'text-[#E9A5BE]'}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User profile & actions footer */}
        <div className="p-4 border-t border-white/10 bg-black/10 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-[#E9A5BE] text-[#54243F] flex items-center justify-center font-bold text-xs">
              {admin ? admin.full_name?.charAt(0) : 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">
                {admin ? admin.full_name : 'Administrateur'}
              </p>
              <p className="text-[10px] text-[#E9A5BE] truncate">
                {admin ? admin.email : 'admin@biyodo.com'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition-colors"
              title="Voir la boutique cliente"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#E9A5BE]" />
              <span>{t('admin.storefrontShort')}</span>
            </Link>

            <button
              onClick={logout}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[11px] font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('admin.logout')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full lg:pl-72 flex flex-col min-h-screen overflow-x-hidden">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#F5DCE5] px-3 sm:px-6 py-3.5 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 text-[#54243F] hover:bg-[#F5DCE5] rounded-xl lg:hidden"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#E9A5BE]">
                {t('admin.portalTitle')}
              </p>
              <h1 className="font-serif font-bold text-base sm:text-lg text-[#54243F] truncate">
                {currentNavItem ? currentNavItem.label : t('admin.portalTitle')}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {canManageWorkers && pathname !== '/admin/workers' && (
              <Link
                href="/admin/workers"
                className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#F5DCE5] hover:bg-[#E9A5BE] text-[#54243F] px-3 py-1.5 rounded-full transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t('admin.nav.workers')}</span>
              </Link>
            )}

            {admin && (
              <div className="hidden sm:flex items-center gap-2 bg-[#FFF9F7] border border-[#F5DCE5] px-3 py-1.5 rounded-full">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-[11px] font-bold text-[#54243F] max-w-[130px] truncate">
                  {admin.full_name}
                </span>
                {roleBadgeLabel && (
                  <span className="text-[10px] bg-[#54243F] text-[#FFF9F7] font-semibold px-2 py-0.5 rounded-full">
                    {roleBadgeLabel}
                  </span>
                )}
              </div>
            )}

            <LanguageSwitcher />

            {/* Database-Triggered Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-xl border border-[#F5DCE5] bg-[#FFF9F7] hover:bg-[#F5DCE5] text-[#54243F] transition-colors"
                aria-label={t('admin.notifications.title')}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 bg-white rounded-3xl border border-[#F5DCE5] shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-[#FFF9F7] border-b border-[#F5DCE5] flex items-center justify-between">
                    <div>
                      <h3 className="font-serif font-bold text-xs text-[#54243F]">
                        {t('admin.notifications.title')}
                      </h3>
                      <p className="text-[10px] text-[#6f6877]">
                        {t('admin.notifications.subtitle')}
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#54243F] hover:text-[#E9A5BE]"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>{t('admin.notifications.markAllRead')}</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F5DCE5]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#6f6877]">
                        {t('admin.notifications.empty')}
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => handleMarkAsRead(notif)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#FFF9F7] transition-colors flex items-start gap-3 ${
                            !notif.is_read ? 'bg-[#F5DCE5]/25' : ''
                          }`}
                        >
                          <span
                            className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                              !notif.is_read ? 'bg-[#54243F]' : 'bg-gray-300'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#54243F] truncate">
                              {notif.title}
                            </p>
                            <p className="text-[11px] text-[#343039] mt-0.5 line-clamp-2">
                              {notif.message}
                            </p>
                            <p className="text-[10px] text-[#6f6877] mt-1">
                              {notif.created_at}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/"
              target="_blank"
              className="hidden lg:flex items-center gap-1.5 text-xs font-semibold text-[#54243F] hover:text-[#E9A5BE] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t('admin.storefrontShort')}</span>
            </Link>

            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50 border border-red-100 px-3 py-1.5 rounded-xl transition-colors"
              title={t('admin.logout')}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('admin.logout')}</span>
            </button>
          </div>
        </header>

        {/* Live New-Order Trigger Toast */}
        {liveToast && (
          <div className="fixed bottom-5 right-5 rtl:right-auto rtl:left-5 z-50 max-w-sm bg-[#54243F] text-white rounded-2xl shadow-2xl border border-[#E9A5BE] p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#E9A5BE] text-[#54243F] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#E9A5BE]">
                {liveToast.notif_type === 'low_stock'
                  ? t('admin.notifications.lowStockToast')
                  : t('admin.notifications.newOrderToast')}
              </p>
              <p className="text-xs font-semibold text-white mt-0.5">{liveToast.title}</p>
              <p className="text-[11px] text-[#F5DCE5] mt-0.5">{liveToast.message}</p>
              <button
                type="button"
                onClick={() => handleMarkAsRead(liveToast)}
                className="mt-2 text-[11px] font-bold underline text-[#E9A5BE] hover:text-white"
              >
                {liveToast.notif_type === 'low_stock'
                  ? t('admin.notifications.viewInventory')
                  : t('admin.notifications.viewOrders')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-white/70 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Page Content */}
        <main className="p-3 sm:p-6 lg:p-10 flex-1 min-w-0 w-full overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
