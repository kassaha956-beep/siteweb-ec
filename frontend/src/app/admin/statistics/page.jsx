'use client';

import React, { useState, useEffect } from 'react';
import { Award, PieChart, MapPin, Users, Download, Clock, Eye, Tag } from 'lucide-react';
import { adminService, resolveImageUrl } from '../../../services/api';

export default function AdminStatisticsPage() {
  const [salesData, setSalesData] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [expensesSummary, setExpensesSummary] = useState({ total_expenses: 0, ads_expenses: 0, other_charges: 0 });
  const [productStats, setProductStats] = useState(null);
  const [period, setPeriod] = useState('daily');
  const [rangeLimit, setRangeLimit] = useState(30);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [chartMetric, setChartMetric] = useState('revenue'); // 'revenue' | 'profit' | 'orders'
  const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'table'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      adminService.getSalesReports({
        period,
        limit: rangeLimit,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
      adminService.getProductReports(),
    ])
      .then(([salesRes, prodRes]) => {
        if (salesRes.data && salesRes.data.success) {
          setSalesData(salesRes.data.data || []);
          setHourlyData(salesRes.data.hourly_distribution || []);
          if (salesRes.data.expenses_summary) {
            setExpensesSummary(salesRes.data.expenses_summary);
          }
        }
        if (prodRes.data && prodRes.data.success) {
          setProductStats(prodRes.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [period, rangeLimit, dateFrom, dateTo]);

  const totalPeriodRevenue = salesData.reduce((acc, row) => acc + parseFloat(row.revenue || 0), 0);
  const totalPeriodProfit = salesData.reduce((acc, row) => acc + parseFloat(row.profit || 0), 0);
  const totalPeriodOrders = salesData.reduce((acc, row) => acc + parseInt(row.orders_count || 0, 10), 0);
  const totalDelivered = salesData.reduce((acc, row) => acc + parseInt(row.delivered_count || 0, 10), 0);
  const totalCancelled = salesData.reduce((acc, row) => acc + parseInt(row.cancelled_count || 0, 10), 0);
  const totalReturned = salesData.reduce((acc, row) => acc + parseInt(row.returned_count || 0, 10), 0);
  const totalReturnLoss = salesData.reduce((acc, row) => acc + parseFloat(row.return_loss || 0), 0);
  const totalExpenses = parseFloat(expensesSummary?.total_expenses || 0);
  const totalAds = parseFloat(expensesSummary?.ads_expenses || 0);
  const otherCharges = parseFloat(expensesSummary?.other_charges || 0);
  const netProfitAfterReturns = totalPeriodProfit - totalReturnLoss - totalExpenses;

  const handleExportCsv = () => {
    if (salesData.length === 0) return;
    const headers = ['Periode', 'Commandes', 'Livrees', 'Retours', 'Perte_Retours_DA', 'Annulees', 'Chiffre_Affaires_DA', 'Benefice_DA'];
    const rows = salesData.map((r) => [
      r.date_label,
      r.orders_count,
      r.delivered_count || 0,
      r.returned_count || 0,
      r.return_loss || 0,
      r.cancelled_count || 0,
      r.revenue,
      r.profit,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biyodo-stats-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getMetricValue = (item) => {
    if (chartMetric === 'profit') return parseFloat(item.profit || 0);
    if (chartMetric === 'orders') return parseInt(item.orders_count || 0, 10);
    return parseFloat(item.revenue || 0);
  };

  const maxChartVal = Math.max(...salesData.map(getMetricValue), 1);
  const maxHourlyVal = Math.max(...hourlyData.map((h) => Number(h.orders_count || 0)), 1);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#54243F]">
            Analytique & Rapports Financiers
          </h2>
          <p className="text-xs text-[#6f6877]">
            Historique des ventes, marges, heures de pointe, performance par wilaya et conversion produits.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={salesData.length === 0}
          className="bg-white border border-[#E9A5BE] text-[#54243F] hover:bg-[#F5DCE5] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exporter CSV</span>
        </button>
      </div>

      {/* Aggregate period KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold">Chiffre d’Affaires</span>
          <p className="text-xl font-bold text-[#54243F]">
            {totalPeriodRevenue.toLocaleString()} DA
          </p>
          <p className="text-[11px] text-emerald-600 font-medium">{salesData.length} période(s)</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold">Bénéfice Net Réel</span>
          <p className={`text-xl font-bold ${netProfitAfterReturns >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
            {netProfitAfterReturns.toLocaleString()} DA
          </p>
          <p className="text-[11px] text-[#6f6877]">
            Brut : {totalPeriodProfit.toLocaleString()} DA ·{' '}
            <span className="text-blue-600 font-semibold">Pubs : -{totalAds.toLocaleString()} DA</span> ·{' '}
            <span className="text-rose-600 font-semibold">Charges : -{otherCharges.toLocaleString()} DA</span> ·{' '}
            <span className="text-orange-600 font-semibold">
              Retours : -{totalReturnLoss.toLocaleString()} DA
            </span>
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold">Commandes</span>
          <p className="text-xl font-bold text-[#54243F]">{totalPeriodOrders}</p>
          <p className="text-[11px] text-[#6f6877]">
            Panier moy. : {totalPeriodOrders > 0 ? Math.round(totalPeriodRevenue / totalPeriodOrders).toLocaleString() : 0} DA
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#F5DCE5] card-shadow space-y-1">
          <span className="text-xs text-[#6f6877] font-semibold">Taux Livraison & Retours</span>
          <p className="text-xl font-bold text-[#54243F]">
            {totalPeriodOrders > 0 ? Math.round((totalDelivered / totalPeriodOrders) * 100) : 0}%
          </p>
          <p className="text-[11px] text-[#6f6877]">
            {totalDelivered} livrées · <span className="text-orange-600">{totalReturned} retours</span> ·{' '}
            <span className="text-red-600">{totalCancelled} annulées</span>
          </p>
        </div>
      </div>

      {/* Sales Table / Chart Representation with Rich Controls */}
      <div className="bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-6">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pb-4 border-b border-[#F5DCE5]">
          <div>
            <h3 className="font-serif font-bold text-lg text-[#54243F]">
              Évolution des Ventes & Bénéfices
            </h3>
            <p className="text-xs text-[#6f6877]">Filtrez par dates, métrique et granularité</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="Date début"
              className="px-2.5 py-1.5 rounded-xl text-xs bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="Date fin"
              className="px-2.5 py-1.5 rounded-xl text-xs bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="text-[11px] font-bold text-red-500 hover:underline px-1"
              >
                Réinit.
              </button>
            )}

            <select
              value={rangeLimit}
              onChange={(e) => setRangeLimit(parseInt(e.target.value, 10))}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]"
            >
              <option value={7}>7 derniers</option>
              <option value={30}>30 derniers</option>
              <option value={90}>90 derniers</option>
              <option value={365}>365 derniers</option>
            </select>

            <select
              value={chartMetric}
              onChange={(e) => setChartMetric(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]"
            >
              <option value="revenue">Métrique : Revenus</option>
              <option value="profit">Métrique : Bénéfice</option>
              <option value="orders">Métrique : Commandes</option>
            </select>

            {[
              { id: 'daily', label: 'Jour' },
              { id: 'weekly', label: 'Semaine' },
              { id: 'monthly', label: 'Mois' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  period === p.id ? 'bg-[#54243F] text-white' : 'bg-[#FFF9F7] text-[#54243F] border border-[#E9A5BE]'
                }`}
              >
                {p.label}
              </button>
            ))}

            <div className="flex rounded-xl overflow-hidden border border-[#E9A5BE]">
              <button
                type="button"
                onClick={() => setViewMode('chart')}
                className={`px-2.5 py-1.5 text-xs font-bold ${viewMode === 'chart' ? 'bg-[#54243F] text-white' : 'bg-white text-[#54243F]'}`}
              >
                Barres
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 text-xs font-bold ${viewMode === 'table' ? 'bg-[#54243F] text-white' : 'bg-white text-[#54243F]'}`}
              >
                Tableau
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-10 text-xs text-[#54243F]">Chargement des statistiques...</div>
        ) : salesData.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#6f6877]">
            Aucune vente enregistrée pour la période sélectionnée.
          </div>
        ) : viewMode === 'chart' ? (
          <div className="space-y-4">
            <div className="h-56 flex items-end gap-2 pt-6 pb-2 overflow-x-auto border-b border-[#F5DCE5]">
              {salesData.map((item, idx) => {
                const val = getMetricValue(item);
                const heightPercent = Math.min(100, Math.max(10, Math.round((val / maxChartVal) * 100)));
                return (
                  <div key={idx} className="flex-1 min-w-[36px] flex flex-col items-center gap-1 group relative h-full justify-end">
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        chartMetric === 'profit'
                          ? 'bg-emerald-600 group-hover:bg-emerald-400'
                          : 'bg-[#54243F] group-hover:bg-[#E9A5BE]'
                      }`}
                    />
                    <span className="text-[9px] text-[#6f6877] font-mono rotate-[-45deg] origin-top-left mt-2 whitespace-nowrap">
                      {item.date_label.slice(-5)}
                    </span>

                    <div className="absolute bottom-full mb-2 hidden group-hover:block bg-[#343039] text-white text-[10px] p-2 rounded-xl whitespace-nowrap shadow-xl z-20">
                      <p className="font-bold">{item.date_label}</p>
                      <p>Ventes : {parseFloat(item.revenue).toLocaleString()} DA</p>
                      <p className="text-emerald-300">Bénéfice : {parseFloat(item.profit).toLocaleString()} DA</p>
                      <p>{item.orders_count} cmd ({item.delivered_count || 0} livrées)</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6f6877] text-right italic">
              Survolez une barre pour voir les montants détaillés.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF9F7] text-[#54243F] uppercase text-[10px] font-bold border-b border-[#F5DCE5]">
                <tr>
                  <th className="p-3">Période</th>
                  <th className="p-3">Commandes</th>
                  <th className="p-3">Livrées</th>
                  <th className="p-3">Retours</th>
                  <th className="p-3">Perte Retours</th>
                  <th className="p-3">Annulées</th>
                  <th className="p-3">Chiffre d’Affaires</th>
                  <th className="p-3">Bénéfice Brut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5DCE5]">
                {salesData.map((r) => (
                  <tr key={r.date_label} className="hover:bg-[#FFF9F7]/50">
                    <td className="p-3 font-mono font-bold text-[#54243F]">{r.date_label}</td>
                    <td className="p-3 font-semibold">{r.orders_count}</td>
                    <td className="p-3 text-emerald-700 font-semibold">{r.delivered_count || 0}</td>
                    <td className="p-3 text-orange-600 font-semibold">{r.returned_count || 0}</td>
                    <td className="p-3 text-orange-600 font-semibold">
                      -{parseFloat(r.return_loss || 0).toLocaleString()} DA
                    </td>
                    <td className="p-3 text-red-600 font-semibold">{r.cancelled_count || 0}</td>
                    <td className="p-3 font-bold text-[#54243F]">{parseFloat(r.revenue).toLocaleString()} DA</td>
                    <td className="p-3 font-bold text-emerald-700">{parseFloat(r.profit).toLocaleString()} DA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Peak Ordering Hours + Top Viewed vs Conversion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#E9A5BE]" />
            <span>Heures de Pointe des Commandes (24h)</span>
          </h3>
          {hourlyData.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-6 text-center">Aucune donnée horaire disponible.</p>
          ) : (
            <div className="h-40 flex items-end gap-1.5 pt-4 pb-2 border-b border-[#F5DCE5]">
              {hourlyData.map((h) => {
                const pct = Math.max(10, Math.round((Number(h.orders_count || 0) / maxHourlyVal) * 100));
                return (
                  <div key={h.hour_of_day} className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end">
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full bg-[#E9A5BE] group-hover:bg-[#54243F] rounded-t-md transition-all"
                    />
                    <span className="text-[9px] font-mono text-[#6f6877]">
                      {String(h.hour_of_day).padStart(2, '0')}h
                    </span>
                    <div className="absolute bottom-full mb-1 hidden group-hover:block bg-[#343039] text-white text-[10px] px-2 py-1 rounded-lg whitespace-nowrap shadow z-20">
                      {String(h.hour_of_day).padStart(2, '0')}h : {h.orders_count} cmd
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <Eye className="w-5 h-5 text-[#E9A5BE]" />
            <span>Produits les Plus Consultés (Vues vs Ventes)</span>
          </h3>
          {!productStats?.top_viewed || productStats.top_viewed.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-6 text-center">Aucune donnée de consultation.</p>
          ) : (
            <div className="divide-y divide-[#F5DCE5]">
              {productStats.top_viewed.map((pv) => (
                <div key={pv.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="font-bold text-[#54243F] truncate">{pv.name}</p>
                    <p className="text-[10px] text-[#6f6877]">Stock : {pv.stock_quantity}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-[#54243F]">{pv.views_count} vues</p>
                    <p className="text-[10px] text-emerald-700">{pv.units_sold} vendus</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Best Sellers and Category breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#E9A5BE]" />
            <span>Top Produits les Plus Vendus</span>
          </h3>

          {!productStats?.best_sellers || productStats.best_sellers.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-8 text-center">
              Le palmarès des ventes sera généré au fil des commandes clients.
            </p>
          ) : (
            <div className="divide-y divide-[#F5DCE5]">
              {productStats.best_sellers.map((p, idx) => (
                <div key={p.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F5DCE5] text-[#54243F] flex items-center justify-center font-bold text-xs shrink-0">
                      {idx + 1}
                    </span>
                    <img
                      src={resolveImageUrl(p.image_url, 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=100&q=80')}
                      alt=""
                      className="w-10 h-10 rounded-xl object-cover"
                    />
                    <div>
                      <p className="font-bold text-[#54243F]">{p.name}</p>
                      <p className="text-[10px] text-[#6f6877]">{p.category_name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#54243F]">
                      {parseFloat(p.total_revenue).toLocaleString()} DA
                    </p>
                    <p className="text-[10px] text-emerald-700">
                      {p.total_sold} vendus
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <PieChart className="w-5 h-5 text-[#E9A5BE]" />
            <span>Répartition par Univers</span>
          </h3>

          {!productStats?.category_sales || productStats.category_sales.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-8 text-center">
              Aucune donnée de catégorie disponible.
            </p>
          ) : (
            <div className="space-y-3 pt-2">
              {productStats.category_sales.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-[#54243F]">{cat.name}</span>
                    <span className="text-[#343039] font-semibold">
                      {parseFloat(cat.total_revenue).toLocaleString()} DA ({cat.orders_count})
                    </span>
                  </div>
                  <div className="w-full bg-[#F5DCE5] h-2 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((parseFloat(cat.total_revenue) / (totalPeriodRevenue || 1)) * 100)
                        )}%`,
                      }}
                      className="bg-[#54243F] h-full rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Wilayas & Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#E9A5BE]" />
            <span>Top 10 Wilayas par Chiffre d’Affaires</span>
          </h3>

          {!productStats?.wilaya_sales || productStats.wilaya_sales.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-6 text-center">Aucune donnée wilaya disponible.</p>
          ) : (
            <div className="space-y-3">
              {productStats.wilaya_sales.map((w) => {
                const maxW = Math.max(...productStats.wilaya_sales.map((x) => parseFloat(x.total_revenue || 0)), 1);
                const pct = Math.max(6, Math.round((parseFloat(w.total_revenue || 0) / maxW) * 100));
                return (
                  <div key={w.id} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-bold text-[#54243F]">{w.code} - {w.name}</span>
                      <span className="font-semibold text-[#343039]">
                        {parseFloat(w.total_revenue).toLocaleString()} DA · {w.orders_count} cmd
                      </span>
                    </div>
                    <div className="w-full bg-[#F5DCE5] h-2 rounded-full overflow-hidden">
                      <div style={{ width: `${pct}%` }} className="bg-[#54243F] h-full rounded-full" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-[2rem] border border-[#F5DCE5] card-shadow p-6 sm:p-8 space-y-4">
          <h3 className="font-serif font-bold text-lg text-[#54243F] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#E9A5BE]" />
            <span>Meilleurs Clients</span>
          </h3>

          {!productStats?.top_customers || productStats.top_customers.length === 0 ? (
            <p className="text-xs text-[#6f6877] py-6 text-center">Aucun client récurrent pour le moment.</p>
          ) : (
            <div className="divide-y divide-[#F5DCE5]">
              {productStats.top_customers.map((c, i) => (
                <div key={`${c.phone}-${i}`} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#54243F]">{c.full_name}</p>
                    <p className="text-[10px] text-[#6f6877] font-mono">{c.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#54243F]">{parseFloat(c.total_spent).toLocaleString()} DA</p>
                    <p className="text-[10px] text-emerald-700">{c.orders_count} commande(s)</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
