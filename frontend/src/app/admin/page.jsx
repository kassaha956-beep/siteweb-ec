'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DollarSign,
  ShoppingBag,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  ArrowRight,
  Boxes,
  Plus,
  MapPin,
  BarChart3,
  Truck,
  Tag,
  Activity,
  RefreshCw,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminService } from '../../services/api';

function calcGrowthPct(current, previous) {
  const cur = parseFloat(current || 0);
  const prev = parseFloat(previous || 0);
  if (prev <= 0) return cur > 0 ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const { admin, loading: authLoading } = useAdminAuth();

  const [stats, setStats] = useState(null);
  const [dailyTrend, setDailyTrend] = useState([]);
  const [topWilayas, setTopWilayas] = useState([]);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [chartMetric, setChartMetric] = useState('revenue'); // 'revenue' | 'orders'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOverview = (isManual = false) => {
    if (isManual) setRefreshing(true);
    adminService.getOverview()
      .then((res) => {
        if (res.data && res.data.success) {
          setStats(res.data.stats);
          setDailyTrend(res.data.daily_trend || []);
          setTopWilayas(res.data.top_wilayas || []);
          setStockAlerts(res.data.stock_alerts || []);
          setRecentActivity(res.data.recent_activity || []);
          setRecentOrders(res.data.recent_orders || []);
        }
      })
      .catch((err) => console.error('Error fetching admin overview', err))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/admin/login');
      return;
    }

    if (admin) {
      fetchOverview(false);
      const onNewOrder = () => fetchOverview(false);
      window.addEventListener('biyodo:new-order', onNewOrder);
      return () => window.removeEventListener('biyodo:new-order', onNewOrder);
    }
  }, [admin, authLoading, router]);

  if (authLoading || loading) {
    return (
      <div className="py-20 text-center">
        <div className="w-12 h-12 border-4 border-[#E9A5BE] border-t-[#54243F] rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs font-semibold text-[#54243F]">Chargement du tableau de bord...</p>
      </div>
    );
  }

  const statusColors = {
    pending: 'bg-amber-100 text-amber-800 border-amber-200',
    confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
    processing: 'bg-purple-100 text-purple-800 border-purple-200',
    shipped: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    cancelled: 'bg-red-100 text-red-800 border-red-200',
  };

  const statusLabels = {
    pending: 'En attente',
    confirmed: 'Confirmée',
    processing: 'En préparation',
    shipped: 'Expédiée',
    delivered: 'Livrée',
    cancelled: 'Annulée',
  };

  const totalRevenue = parseFloat(stats?.total_revenue || 0);
  const grossProfit = parseFloat(stats?.total_gross_profit || 0);
  const marginPct = totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;
  const revenueGrowth = calcGrowthPct(stats?.last_7d_revenue, stats?.prev_7d_revenue);
  const ordersGrowth = calcGrowthPct(stats?.last_7d_orders, stats?.prev_7d_orders);

  const totalOrders = Number(stats?.total_orders || 0);
  const deliveredOrders = Number(stats?.delivered_orders || 0);
  const cancelledOrders = Number(stats?.cancelled_orders || 0);
  const returnedOrders = Number(stats?.returned_orders || 0);
  const returnDeliveryLoss = parseFloat(stats?.return_delivery_loss || 0);
  const netProfitAfterReturns = parseFloat(
    stats?.net_profit_after_returns !== undefined
      ? stats.net_profit_after_returns
      : grossProfit - returnDeliveryLoss
  );
  const deliveryRate = totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 0;
  const cancelRate = totalOrders > 0 ? Math.round((cancelledOrders / totalOrders) * 100) : 0;

  const homeOrders = Number(stats?.home_orders || 0);
  const stopDeskOrders = Number(stats?.stop_desk_orders || 0);
  const totalDeliveryTyped = homeOrders + stopDeskOrders;
  const homePct = totalDeliveryTyped > 0 ? Math.round((homeOrders / totalDeliveryTyped) * 100) : 0;

  const pipelineItems = [
    { key: 'pending', label: 'En attente', count: Number(stats?.pending_orders || 0), bar: 'bg-amber-400' },
    { key: 'confirmed', label: 'Confirmées', count: Number(stats?.confirmed_orders || 0), bar: 'bg-blue-500' },
    { key: 'processing', label: 'En préparation', count: Number(stats?.processing_orders || 0), bar: 'bg-purple-500' },
    { key: 'shipped', label: 'Expédiées', count: Number(stats?.shipped_orders || 0), bar: 'bg-indigo-500' },
    { key: 'delivered', label: 'Livrées', count: deliveredOrders, bar: 'bg-emerald-500' },
    { key: 'returned', label: 'Retournées', count: returnedOrders, bar: 'bg-orange-400' },
    { key: 'cancelled', label: 'Annulées', count: cancelledOrders, bar: 'bg-red-400' },
  ];

  const maxTrendVal = Math.max(
    ...dailyTrend.map((d) =>
      chartMetric === 'revenue' ? parseFloat(d.revenue || 0) : Number(d.orders_count || 0)
    ),
    1
  );
  const maxWilayaRevenue = Math.max(...topWilayas.map((w) => parseFloat(w.total_revenue || 0)), 1);

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Quick Actions */}
      <div className="bg-gradient-to-r from-[#54243F] via-[#431a32] to-[#54243F] rounded-[2rem] p-6 sm:p-8 text-white flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 shadow-xl">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E9A5BE]">
            Tableau de bord exécutif
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#FFF9F7] mt-1">
            Bonjour, {admin?.full_name || 'Directeur'} !
          </h2>
          <p className="text-xs text-[#F5DCE5] mt-1">
            Aujourd’hui : <strong>{stats?.today_orders || 0} commande(s)</strong> pour{' '}
            <strong>{parseFloat(stats?.today_revenue || 0).toLocaleString()} DA</strong> ·{' '}
            {stats?.total_products || 0} produits ({stats?.total_packs || 0} packs)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fetchOverview(true)}
            disabled={refreshing}
            className="bg-white/10 text-white hover:bg-white/20 px-3.5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E9A5BE] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <Link
            href="/admin/statistics"
            className="bg-white/10 text-white hover:bg-white/20 px-3.5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#E9A5BE]" />
            <span>Rapports</span>
          </Link>
          <Link
            href="/admin/products"
            className="bg-[#E9A5BE] text-[#54243F] px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 hover:bg-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouveau Produit</span>
          </Link>
          <Link
            href="/admin/orders"
            className="bg-white/10 text-white hover:bg-white/20 px-3.5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#E9A5BE]" />
            <span>Commandes</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5DCE5] card-shadow space-y-2">
          <div className="flex items-center justify-between text-[#54243F]">
            <span className="text-xs font-semibold text-[#6f6877]">Chiffre d’Affaires</span>
            <div className="w-8 h-8 rounded-xl bg-[#F5DCE5] flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-[#54243F]" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#54243F]">
            {totalRevenue.toLocaleString()} DA
          </p>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#6f6877]">7j : {parseFloat(stats?.last_7d_revenue || 0).toLocaleString()} DA</span>
            <span className={`font-bold px-1.5 py-0.5 rounded-md ${revenueGrowth >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {revenueGrowth >= 0 ? `+${revenueGrowth}%` : `${revenueGrowth}%`}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5DCE5] card-shadow space-y-2">
          <div className="flex items-center justify-between text-[#54243F]">
            <span className="text-xs font-semibold text-[#6f6877]">Bénéfice Net (après retours)</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700">
            {netProfitAfterReturns.toLocaleString()} DA
          </p>
          <div className="flex items-center justify-between text-[11px] gap-1 flex-wrap">
            <span className="text-orange-600 font-semibold">
              Retours ({returnedOrders}) : -{returnDeliveryLoss.toLocaleString()} DA
            </span>
            <span className="text-rose-600 font-semibold">
              Charges/Pubs : -{parseFloat(stats?.total_expenses || 0).toLocaleString()} DA
            </span>
            <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
              {marginPct}%
            </span>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5DCE5] card-shadow space-y-2">
          <div className="flex items-center justify-between text-[#54243F]">
            <span className="text-xs font-semibold text-[#6f6877]">Total Commandes</span>
            <div className="w-8 h-8 rounded-xl bg-[#F5DCE5] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 text-[#54243F]" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#54243F]">
            {totalOrders}
          </p>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#6f6877]">Panier moy. {Math.round(parseFloat(stats?.avg_order_value || 0)).toLocaleString()} DA</span>
            <span className={`font-bold px-1.5 py-0.5 rounded-md ${ordersGrowth >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {ordersGrowth >= 0 ? `+${ordersGrowth}%` : `${ordersGrowth}%`}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5DCE5] card-shadow space-y-2">
          <div className="flex items-center justify-between text-[#54243F]">
            <span className="text-xs font-semibold text-[#6f6877]">Clients & Livraison</span>
            <div className="w-8 h-8 rounded-xl bg-[#F5DCE5] flex items-center justify-center">
              <Users className="w-4 h-4 text-[#54243F]" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#54243F]">
            {stats?.total_customers || 0} <span className="text-xs font-normal text-[#6f6877]">clients</span>
          </p>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-emerald-700 font-semibold">Livrées {deliveryRate}%</span>
            <span className="text-red-600 font-semibold">Annulées {cancelRate}%</span>
          </div>
        </div>
      </div>

      {/* Visual Analytics Row: 7-Day Trend (with Metric Switcher) + Order Pipeline Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif font-bold text-base text-[#54243F]">
                Performance des 7 derniers jours
              </h3>
              <p className="text-[11px] text-[#6f6877]">
                {chartMetric === 'revenue' ? 'Chiffre d’affaires journalier (DA)' : 'Nombre de commandes par jour'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  chartMetric === 'revenue'
                    ? 'bg-[#54243F] text-white'
                    : 'bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]'
                }`}
              >
                Revenus
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('orders')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  chartMetric === 'orders'
                    ? 'bg-[#54243F] text-white'
                    : 'bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]'
                }`}
              >
                Commandes
              </button>
            </div>
          </div>

          {dailyTrend.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-[#6f6877]">
              Aucune commande enregistrée sur les 7 derniers jours.
            </div>
          ) : (
            <div className="h-44 flex items-end gap-3 pt-6 pb-2 border-b border-[#F5DCE5]">
              {dailyTrend.map((d) => {
                const val = chartMetric === 'revenue' ? parseFloat(d.revenue || 0) : Number(d.orders_count || 0);
                const pct = Math.max(8, Math.round((val / maxTrendVal) * 100));
                return (
                  <div key={d.date_label} className="flex-1 flex flex-col items-center gap-1.5 group relative h-full justify-end">
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full max-w-[42px] bg-[#54243F] group-hover:bg-[#E9A5BE] rounded-t-xl transition-all"
                    />
                    <span className="text-[10px] font-mono text-[#6f6877]">
                      {d.date_label.slice(5)}
                    </span>
                    <div className="absolute bottom-full mb-1 hidden group-hover:block bg-[#343039] text-white text-[10px] p-2 rounded-xl whitespace-nowrap shadow-xl z-20">
                      <p className="font-bold">{d.date_label}</p>
                      <p>{parseFloat(d.revenue || 0).toLocaleString()} DA</p>
                      <p className="text-[#E9A5BE]">{d.orders_count} commande(s)</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#54243F]">
              Pipeline des Commandes
            </h3>
            <span className="text-[11px] font-semibold text-[#6f6877]">{totalOrders} total</span>
          </div>

          <div className="space-y-2.5">
            {pipelineItems.map((item) => {
              const pct = totalOrders > 0 ? Math.round((item.count / totalOrders) * 100) : 0;
              return (
                <div key={item.key} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#343039]">{item.label}</span>
                    <span className="font-bold text-[#54243F]">
                      {item.count} <span className="text-[10px] font-normal text-[#6f6877]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#FFF9F7] border border-[#F5DCE5] rounded-full overflow-hidden">
                    <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${item.bar}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Wilayas + Operational Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-[#F5DCE5] card-shadow space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-sm text-[#54243F] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#E9A5BE]" />
              <span>Top 5 Wilayas</span>
            </h3>
            <Link href="/admin/wilayas" className="text-[11px] font-bold text-[#54243F] hover:underline">
              Tarifs →
            </Link>
          </div>
          {topWilayas.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-4 text-center">Aucune donnée wilaya pour l’instant.</p>
          ) : (
            <div className="space-y-2.5">
              {topWilayas.map((w) => {
                const wPct = Math.max(8, Math.round((parseFloat(w.total_revenue || 0) / maxWilayaRevenue) * 100));
                return (
                  <div key={w.id} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#54243F]">{w.code} - {w.name}</span>
                      <span className="text-[#343039] font-bold">
                        {parseFloat(w.total_revenue).toLocaleString()} DA ({w.orders_count})
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#F5DCE5] rounded-full overflow-hidden">
                      <div style={{ width: `${wPct}%` }} className="h-full bg-[#54243F] rounded-full" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-[#6f6877] font-semibold">Commandes à Traiter</p>
              <p className="text-lg font-bold text-[#54243F]">
                {stats?.pending_orders || 0} en attente
              </p>
              <Link href="/admin/orders" className="text-[11px] text-[#E9A5BE] font-bold hover:underline">
                Traiter maintenant →
              </Link>
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-[#6f6877] font-semibold">Alerte Stock Faible</p>
              <p className="text-lg font-bold text-red-700">
                {stats?.low_stock_products || 0} faible(s) · {stats?.out_of_stock_products || 0} rupture(s)
              </p>
              <Link href="/admin/inventory" className="text-[11px] text-[#54243F] font-bold hover:underline">
                Gérer l’inventaire →
              </Link>
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F5DCE5] text-[#54243F] flex items-center justify-center shrink-0">
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-[#6f6877] font-semibold">Valeur Stock en Magasin</p>
              <p className="text-lg font-bold text-[#54243F]">
                {parseFloat(stats?.inventory_cost_valuation || 0).toLocaleString()} DA
              </p>
              <p className="text-[11px] text-[#6f6877]">
                Vente : {parseFloat(stats?.inventory_retail_valuation || 0).toLocaleString()} DA
              </p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F5DCE5] text-[#54243F] flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-[#6f6877] font-semibold">Mode de Livraison</p>
              <p className="text-sm font-bold text-[#54243F] mt-0.5">
                Domicile {homePct}% · Stop-Desk {totalDeliveryTyped > 0 ? 100 - homePct : 0}%
              </p>
              <p className="text-[11px] text-[#6f6877]">
                {homeOrders} domicile / {stopDeskOrders} bureau
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stock Alerts Watchlist + Recent Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#54243F] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <span>Alertes Stock Critique</span>
            </h3>
            <Link href="/admin/inventory" className="text-xs font-bold text-[#54243F] hover:underline">
              Inventaire →
            </Link>
          </div>
          {stockAlerts.length === 0 ? (
            <p className="text-xs text-emerald-700 bg-emerald-50 p-4 rounded-2xl text-center font-medium">
              Tous les produits actifs ont un stock sain (&gt; 10 unités).
            </p>
          ) : (
            <div className="divide-y divide-[#F5DCE5]">
              {stockAlerts.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-3">
                    <p className="font-bold text-[#54243F] truncate">{item.name}</p>
                    <p className="text-[10px] text-[#6f6877] font-mono">SKU: {item.sku || 'N/A'}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                      item.stock_quantity <= 0
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.stock_quantity <= 0 ? 'Rupture' : `${item.stock_quantity} restant(s)`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#54243F] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#E9A5BE]" />
              <span>Activité Récente de l’Équipe</span>
            </h3>
            <Link href="/admin/workers" className="text-xs font-bold text-[#54243F] hover:underline">
              Équipe →
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-6 text-center">
              Aucune activité récente enregistrée.
            </p>
          ) : (
            <div className="divide-y divide-[#F5DCE5]">
              {recentActivity.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#54243F] truncate">{act.details || act.action}</p>
                    <p className="text-[10px] text-[#6f6877]">
                      Par <strong>{act.actor_name || 'Admin'}</strong>
                    </p>
                  </div>
                  <span className="text-[10px] text-[#6f6877] whitespace-nowrap">
                    {new Date(act.created_at).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-5">
        <div className="flex justify-between items-center pb-4 border-b border-[#F5DCE5]">
          <div>
            <h3 className="font-serif font-bold text-lg text-[#54243F]">
              Dernières Commandes Clients
            </h3>
            <p className="text-xs text-[#6f6877]">
              Commandes enregistrées récemment depuis la boutique.
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="text-xs font-bold text-[#54243F] hover:text-[#E9A5BE] flex items-center gap-1 transition-colors"
          >
            <span>Voir toutes ({totalOrders})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="text-center py-12 text-xs text-[#6f6877]">
            Aucune commande récente enregistrée.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase tracking-wider text-[10px] font-bold">
                <tr>
                  <th className="p-3.5 rounded-l-xl">Réf. Commande</th>
                  <th className="p-3.5">Client</th>
                  <th className="p-3.5">Wilaya</th>
                  <th className="p-3.5">Montant</th>
                  <th className="p-3.5">Statut</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FFF9F7]/50 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-[#54243F]">
                      {ord.order_reference}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#343039]">{ord.full_name}</p>
                      <p className="text-[10px] text-[#6f6877]">{ord.phone}</p>
                      {ord.order_notes && (
                        <p className="text-[10px] text-[#54243F] italic truncate max-w-[180px]" title={ord.order_notes}>
                          « {ord.order_notes} »
                        </p>
                      )}
                    </td>
                    <td className="p-3.5 text-[#343039] font-medium">
                      <p>{ord.wilaya_code ? `${ord.wilaya_code} - ` : ''}{ord.wilaya_name}</p>
                      {ord.commune && (
                        <p className="text-[10px] text-[#6f6877]">{ord.commune}</p>
                      )}
                    </td>
                    <td className="p-3.5 font-bold text-[#54243F]">
                      {parseFloat(ord.total_amount).toLocaleString()} DA
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          statusColors[ord.status] || 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {statusLabels[ord.status] || ord.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-[#6f6877]">
                      {new Date(ord.created_at).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="p-3.5 text-right">
                      <Link
                        href="/admin/orders"
                        className="text-xs font-bold text-[#54243F] hover:text-[#E9A5BE] underline"
                      >
                        Détails
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
