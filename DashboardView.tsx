import React from "react";
import { WorkspaceData, AuthSession } from "../types";
import { ShoppingBag, TrendingUp, HelpCircle, ArrowRight, Package, ClipboardCheck, DollarSign, AlertCircle, ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { useLanguage } from "../contexts/LanguageContext";

interface DashboardViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onNavigate: (tab: string) => void;
}

export default function DashboardView({ workspace, session, onNavigate }: DashboardViewProps) {
  const { language, t } = useLanguage();

  // 1. Data Processing
  const todayStr = new Date().toLocaleDateString("id-ID", { year: "numeric", month: "2-digit", day: "2-digit" }).split("/").reverse().join("-");
  const currentMonthYear = new Date().toLocaleDateString("id-ID", { year: "numeric", month: "2-digit" }).split("/").reverse().join("-"); // YYYY-MM

  // Penjualan Hari Ini & Total Transaksi Hari ini
  const transactionsToday = workspace.transactions.filter((tx) => tx.tanggal.substring(0, 10) === todayStr);
  const penjualanHariIni = transactionsToday.reduce((sum, tx) => sum + tx.total, 0);
  const totalTransaksiHariIni = transactionsToday.length;

  // Keuntungan Hari Ini
  const keuntunganHariIni = transactionsToday.reduce((sum, tx) => {
    const txProfit = tx.items.reduce((pSum, item) => {
      const profitPerItem = (item.hargaJual - item.hargaModal) * item.qty;
      return pSum + profitPerItem;
    }, 0);
    return sum + txProfit;
  }, 0);

  // Active Kasbons
  const kasbonsAktif = workspace.kasbons.filter((k) => k.status === "BELUM BAYAR" || k.status === "CICILAN");
  const totalKasbonAktifNominal = kasbonsAktif.reduce((sum, k) => sum + k.sisaHutang, 0);

  // Inventory
  const barangHampirHabis = workspace.items.filter((item) => item.stok <= 5);
  const totalStok = workspace.items.reduce((sum, item) => sum + item.stok, 0);

  // Total Lifetime State
  const totalTransaksi = workspace.transactions.length;

  // Pendapatan Bulanan
  const transactionsThisMonth = workspace.transactions.filter((tx) => tx.tanggal.substring(0, 7) === currentMonthYear);
  const pendapatanBulanan = transactionsThisMonth.reduce((sum, tx) => sum + tx.total, 0);

  // 2. Weekly Performance Data (7 Days Back)
  const getLast7Days = () => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toLocaleDateString("id-ID", { year: "numeric", month: "2-digit", day: "2-digit" }).split("/").reverse().join("-");
      const label = d.toLocaleDateString(language === "id" ? "id-ID" : "en-US", { weekday: "short" });
      
      const dayTxs = workspace.transactions.filter((tx) => tx.tanggal.substring(0, 10) === dateKey);
      const sales = dayTxs.reduce((sum, tx) => sum + tx.total, 0);
      const profit = dayTxs.reduce((sum, tx) => {
        return sum + tx.items.reduce((p, item) => p + (item.hargaJual - item.hargaModal) * item.qty, 0);
      }, 0);

      arr.push({ dateKey, label, sales, profit });
    }
    return arr;
  };

  const weeklyData = getLast7Days();
  const maxWeeklySale = Math.max(...weeklyData.map((d) => d.sales), 100000);

  // Top Items sold this month
  const getTopItems = () => {
    const counter: Record<string, { qty: number; name: string; revenue: number }> = {};
    workspace.transactions.forEach((tx) => {
      tx.items.forEach((it) => {
        if (!counter[it.barangId]) {
          counter[it.barangId] = { qty: 0, name: it.nama, revenue: 0 };
        }
        counter[it.barangId].qty += it.qty;
        counter[it.barangId].revenue += it.qty * it.hargaJual;
      });
    });
    return Object.values(counter).sort((a, b) => b.qty - a.qty).slice(0, 4);
  };
  const topItems = getTopItems();

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 11) return t.dashboard.morning;
    if (hr < 15) return t.dashboard.afternoonClean;
    if (hr < 18) return t.dashboard.afternoon;
    return t.dashboard.night;
  };

  const formattedRole = session.role === "PEMILIK" ? t.common.owner : session.role === "ADMIN" ? t.common.admin : t.common.cashier;

  return (
    <div className="space-y-6">
      {/* Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-[#1E293B] to-[#0F172A] p-6 rounded-2xl border border-[#334155]/40 shadow-sm">
        <div>
          <h2 className="text-2xl font-display font-semibold text-white">{getGreeting()}, {session.nama}! 👋</h2>
          <p className="text-slate-400 text-sm mt-1">
            {t.dashboard.welcome} <strong className="text-[#3B82F6]">{workspace.namaToko}</strong> {t.dashboard.as} <strong className="text-[#22C55E] font-medium">{formattedRole}</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onNavigate("KASIR")}
            className="px-5 py-2.5 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-xl text-sm font-medium transition shadow-md shadow-blue-500/10 flex items-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{t.dashboard.startCashier}</span>
          </button>
          <button
            onClick={() => onNavigate("AI_ANALYST")}
            className="px-5 py-2.5 bg-[#1E293B] hover:bg-[#334155] text-slate-200 rounded-xl border border-[#334155] text-sm font-medium transition flex items-center gap-2 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>{t.dashboard.aiAnalysis}</span>
          </button>
        </div>
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {/* Stat 1 */}
        <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-[#3B82F6] rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-medium tracking-wider">{t.dashboard.salesToday}</p>
            <p className="text-xl font-mono font-semibold text-[#F8FAFC] mt-0.5">
              Rp {penjualanHariIni.toLocaleString("id-ID")}
            </p>
            <p className="text-[10.5px] text-slate-505 mt-0.5">{totalTransaksiHariIni} {t.dashboard.transactionsTodayCount}</p>
          </div>
        </div>

        {/* Stat 2 */}
        <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-[#22C55E] rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-medium tracking-wider">{t.dashboard.profitToday}</p>
            <p className="text-xl font-mono font-semibold text-emerald-400 mt-0.5">
              Rp {keuntunganHariIni.toLocaleString("id-ID")}
            </p>
            <p className="text-[10.5px] text-slate-500 mt-0.5">{t.dashboard.autoCalculated}</p>
          </div>
        </div>

        {/* Stat 3 */}
        <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-medium tracking-wider">{t.dashboard.activeKasbon}</p>
            <p className="text-xl font-mono font-semibold text-amber-500 mt-0.5">
              Rp {totalKasbonAktifNominal.toLocaleString("id-ID")}
            </p>
            <p className="text-[10.5px] text-slate-500 mt-0.5">{kasbonsAktif.length} {language === "id" ? "pelanggan" : "customers"}</p>
          </div>
        </div>

        {/* Stat 4 */}
        <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-404 uppercase font-medium tracking-wider">{language === "id" ? "Stok Kritis" : "Low Stock Alert"}</p>
            <p className="text-xl font-mono font-semibold text-rose-400 mt-0.5">
              {barangHampirHabis.length} Item
            </p>
            <p className="text-[10.5px] text-slate-500 mt-0.5">Stok &le; 5 {language === "id" ? "unit" : "units"}</p>
          </div>
        </div>
      </div>

      {/* Second Row Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Stat extra 1 */}
        <div className="bg-[#1E293B]/70 p-4 rounded-xl border border-[#334155]/30">
          <p className="text-xs text-slate-404 font-medium uppercase">{language === "id" ? "Total Keseluruhan Stok" : "Total Inventory Stock"}</p>
          <p className="text-2xl font-mono font-bold text-white mt-1">{totalStok.toLocaleString("id-ID")} Pcs</p>
        </div>
        {/* Stat extra 2 */}
        <div className="bg-[#1E293B]/70 p-4 rounded-xl border border-[#334155]/30">
          <p className="text-xs text-slate-404 font-medium uppercase">{language === "id" ? "Total Transaksi" : "Total Lifetime Transactions"}</p>
          <p className="text-2xl font-mono font-bold text-slate-200 mt-1">{totalTransaksi} {language === "id" ? "Kali" : "Times"}</p>
        </div>
        {/* Stat extra 3 */}
        <div className="bg-[#1E293B]/70 p-4 rounded-xl border border-[#334155]/30 sm:col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-404 font-medium uppercase">{language === "id" ? "Pendapatan Bulan Ini" : "This Month turnover"}</p>
          <p className="text-2xl font-mono font-bold text-[#3B82F6] mt-1">Rp {pendapatanBulanan.toLocaleString("id-ID")}</p>
        </div>
      </div>

      {/* Charts & Lists Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Chart Card */}
        <div className="bg-[#1E293B] p-6 rounded-2xl border border-[#334155]/40 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-display font-medium text-white">{t.dashboard.weeklyPerformance}</h3>
              <p className="text-slate-404 text-xs mt-0.5">{language === "id" ? "Tinjauan tren penjualan 7 hari terakhir" : "Turnover trends overview for last 7 days"}</p>
            </div>
            <span className="text-[10.5px] text-[#3B82F6] bg-blue-500/10 px-2 py-1 rounded font-medium uppercase tracking-wider">Real-time</span>
          </div>

          {/* Visualizing Bar chart */}
          <div className="h-56 flex items-end justify-between gap-2 pt-4">
            {weeklyData.map((day, idx) => {
              const heightPct = (day.sales / maxWeeklySale) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center group h-full justify-end">
                  {/* Tooltip on Hover */}
                  <div className="opacity-0 group-hover:opacity-100 transition duration-200 bg-[#0F172A] border border-[#334155] p-2 rounded text-[10px] font-mono absolute transform -translate-y-16 pointer-events-none shadow-xl z-20 whitespace-nowrap">
                    <p className="text-slate-300 font-sans font-medium">{day.dateKey}</p>
                    <p className="text-[#3B82F6] mt-0.5">Sales: Rp {day.sales.toLocaleString("id-ID")}</p>
                    <p className="text-emerald-400">{language === "id" ? "Untung" : "Profit"}: Rp {day.profit.toLocaleString("id-ID")}</p>
                  </div>
                  
                  {/* Color bar */}
                  <div className="w-full relative flex flex-col justify-end items-center">
                    {/* Profit Bar (inside or back) */}
                    {day.profit > 0 && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.min((day.profit / maxWeeklySale) * 100, 100)}%` }}
                        className="w-1/2 bg-emerald-500 rounded-t-sm absolute z-10 bottom-0"
                      />
                    )}
                    {/* Main Sales Bar */}
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(heightPct, 4)}%` }}
                      className="w-4/5 bg-blue-500/25 group-hover:bg-[#3B82F6]/40 rounded-t transition-colors"
                    />
                  </div>

                  {/* Label */}
                  <span className="text-slate-404 text-xs mt-2 font-medium">{day.label}</span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[#334155]/40 text-xs">
            <div className="flex items-center gap-1.5 text-blue-400">
              <span className="w-3 h-3 rounded-sm bg-blue-500/30 inline-block border border-blue-400"></span>
              <span>{language === "id" ? "Penjualan" : "Sales Revenue"}</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block"></span>
              <span>{language === "id" ? "Laba Bersih" : "Net Profit"}</span>
            </div>
          </div>
        </div>

        {/* Right Side Info Panels */}
        <div className="space-y-6">
          {/* Top Products Card */}
          <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40">
            <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-300 mb-4">{t.dashboard.topProducts}</h3>
            {topItems.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs">
                {language === "id" ? "Belum ada transaksi terekam." : "No transactions recorded yet."}
              </div>
            ) : (
              <div className="space-y-3">
                {topItems.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0F172A]/40 border border-[#334155]/10">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-lg bg-blue-500/10 text-[#3B82F6] flex items-center justify-center font-display text-xs font-bold">
                        {idx + 1}
                      </span>
                      <p className="text-sm text-slate-200 font-medium truncate max-w-[140px]">{item.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-404 font-mono font-medium">{item.qty} {language === "id" ? "Terjual" : "Sold"}</p>
                      <p className="text-[10.5px] text-slate-500">Rp {item.revenue.toLocaleString("id-ID")}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock Watch */}
          <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-rose-400">{language === "id" ? "Stok Kritis" : "Critical Stock"}</h3>
              <button
                onClick={() => onNavigate("BARANG_MASUK")}
                className="text-xs text-[#3B82F6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Restock</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            
            {barangHampirHabis.length === 0 ? (
              <div className="text-emerald-400 text-xs py-4 flex items-center justify-center gap-2">
                <ClipboardCheck className="w-4 h-4" />
                <span>{language === "id" ? "Semua stok aman & terkendali!" : "All stocks safe and sound!"}</span>
              </div>
            ) : (
              <div className="max-h-[140px] overflow-y-auto space-y-2 pr-1">
                {barangHampirHabis.map((item, idx) => (
                  <div key={idx} className="p-2 bg-rose-950/20 border border-rose-500/20 rounded-lg flex justify-between items-center text-xs">
                    <span className="text-slate-300 font-medium max-w-[150px] truncate">{item.nama}</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono font-bold">
                      {item.stok === 0 ? (language === "id" ? "KOSONG" : "EMPTY") : `${item.stok} unit`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
