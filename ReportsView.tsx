import React, { useState } from "react";
import { WorkspaceData, AuthSession, Transaction } from "../types";
import { Calendar, Download, Printer, TrendingUp, DollarSign, Wallet, Award, BarChart2 } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { useLanguage } from "../contexts/LanguageContext";

interface ReportsViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
}

type PeriodType = "HARIAN" | "MINGGUAN" | "BULANAN" | "TAHUNAN";

export default function ReportsView({ workspace, session }: ReportsViewProps) {
  const { language, t } = useLanguage();
  const [period, setPeriod] = useState<PeriodType>("HARIAN");

  const transactions = workspace.transactions || [];

  // Calculate stats corresponding to selected period
  const filterTransactionsByPeriod = (p: PeriodType): Transaction[] => {
    const now = new Date();
    
    return transactions.filter((tx) => {
      const txDate = new Date(tx.tanggal);
      
      switch (p) {
        case "HARIAN": {
          const todayLocal = now.toLocaleDateString("id-ID", { year: "numeric", month: "2-digit", day: "2-digit" }).split("/").reverse().join("-");
          return tx.tanggal.substring(0, 10) === todayLocal;
        }
        case "MINGGUAN": {
          // within last 7 days
          const diffTime = Math.abs(now.getTime() - txDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return diffDays <= 7;
        }
        case "BULANAN": {
          const currentMonth = now.toLocaleDateString("id-ID", { year: "numeric", month: "2-digit" }).split("/").reverse().join("-");
          return tx.tanggal.substring(0, 7) === currentMonth;
        }
        case "TAHUNAN": {
          return txDate.getFullYear() === now.getFullYear();
        }
        default:
          return true;
      }
    });
  };

  const periodTxs = filterTransactionsByPeriod(period);

  // Statistics Computations
  const totalOmset = periodTxs.reduce((sum, tx) => sum + tx.total, 0);

  const totalModal = periodTxs.reduce((sum, tx) => {
    const cost = tx.items.reduce((cSum, item) => cSum + (item.hargaModal * item.qty), 0);
    return sum + cost;
  }, 0);

  const totalKeuntungan = totalOmset - totalModal;

  const totalKasbon = periodTxs
    .filter((tx) => tx.jenis === "KASBON")
    .reduce((sum, tx) => sum + tx.total, 0);

  // Best selling products for this segment
  const getPeriodTopItems = () => {
    const counter: Record<string, { qty: number; name: string; revenue: number; profit: number }> = {};
    periodTxs.forEach((tx) => {
      tx.items.forEach((it) => {
        if (!counter[it.barangId]) {
          counter[it.barangId] = { qty: 0, name: it.nama, revenue: 0, profit: 0 };
        }
        counter[it.barangId].qty += it.qty;
        counter[it.barangId].revenue += it.qty * it.hargaJual;
        counter[it.barangId].profit += it.qty * (it.hargaJual - it.hargaModal);
      });
    });
    return Object.values(counter).sort((a, b) => b.qty - a.qty).slice(0, 5);
  };

  const topItems = getPeriodTopItems();

  // Export CSV download helper
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "ID Transaksi,Tanggal,Nama Pelanggan,Jenis,Item Terbeli,Total Omset,Total Modal,Laba Bersih\n";

    periodTxs.forEach((tx) => {
      const itemNames = tx.items.map((it) => `${it.nama} (x${it.qty})`).join("; ");
      const itemsCost = tx.items.reduce((sum, it) => sum + (it.hargaModal * it.qty), 0);
      const itemsLaba = tx.total - itemsCost;
      const row = `"${tx.id}","${new Date(tx.tanggal).toLocaleString("id-ID")}","${tx.namaPelanggan || "-"}","${tx.jenis}","${itemNames}",${tx.total},${itemsCost},${itemsLaba}`;
      csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Laporan_Kasir_${period}_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    logActivityToWorkspace(workspace.emailOwner, session.nama, `Mengekspor laporan CSV untuk periode ${period}`);
  };

  const handleExportExcelSimulated = () => {
    let excelContent = "data:application/vnd.ms-excel;charset=utf-8,";
    excelContent += "KASIR AI FINANCIAL STATEMENTS - " + workspace.namaToko.toUpperCase() + "\n";
    excelContent += "Laporan Periode: " + period + " - Dicetak: " + new Date().toLocaleDateString(language === "id" ? "id-ID" : "en-US") + "\n\n";
    excelContent += "ID Transaksi\tTanggal\tJenis\tPelanggan\tTotal Omset\tTotal Modal HPP\tKeuntungan Bersih\n";

    periodTxs.forEach((tx) => {
      const itemsCost = tx.items.reduce((sum, it) => sum + (it.hargaModal * it.qty), 0);
      const row = `${tx.id}\t${new Date(tx.tanggal).toLocaleDateString(language === "id" ? "id-ID" : "en-US")}\t${tx.jenis}\t${tx.namaPelanggan || "-"}\t${tx.total}\t${itemsCost}\t${tx.total - itemsCost}`;
      excelContent += row + "\n";
    });

    const encodedUri = encodeURI(excelContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Laporan_Keuangan_Kasir_${period}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    logActivityToWorkspace(workspace.emailOwner, session.nama, `Mengekspor laporan Excel untuk periode ${period}`);
  };

  const getTranslatedPeriod = (p: string) => {
    switch (p) {
      case "HARIAN": return language === "id" ? "HARIAN" : "DAILY";
      case "MINGGUAN": return language === "id" ? "MINGGUAN" : "WEEKLY";
      case "BULANAN": return language === "id" ? "BULANAN" : "MONTHLY";
      case "TAHUNAN": return language === "id" ? "TAHUNAN" : "ANNUAL";
      default: return p;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-white">{t.reports.title}</h2>
          <p className="text-slate-400 text-xs mt-0.5">{language === "id" ? "Pantau omset toko, modal hpp, laba, dan riwayat piutang kasbon secara periodik" : "Monitor sales turnover, cost capital, net margin, and outstanding debts periodically."}</p>
        </div>

        {/* Exports Buttons */}
        <div className="flex flex-wrap gap-1.5 no-print">
          <button
            onClick={handleExportCSV}
            disabled={periodTxs.length === 0}
            className="px-3 py-2 bg-[#1E293B] hover:bg-[#334155] border border-[#334155] text-slate-300 hover:text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleExportExcelSimulated}
            disabled={periodTxs.length === 0}
            className="px-3 py-2 bg-[#1E293B] hover:bg-[#334155] border border-[#334155] text-slate-300 hover:text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Excel (.xls)</span>
          </button>
          <button
            onClick={() => window.print()}
            disabled={periodTxs.length === 0}
            className="px-3 py-2 bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{language === "id" ? "Cetak PDF" : "Print PDF"}</span>
          </button>
        </div>
      </div>

      {/* Period Selection Controls */}
      <div className="bg-[#1E293B] p-2 rounded-xl border border-[#334155]/40 flex gap-1 w-fit no-print">
        {[
          { key: "HARIAN", label: language === "id" ? "Hari Ini" : "Today" },
          { key: "MINGGUAN", label: language === "id" ? "Minggu Ini" : "This Week" },
          { key: "BULANAN", label: language === "id" ? "Bulan Ini" : "This Month" },
          { key: "TAHUNAN", label: language === "id" ? "Tahun Ini" : "This Year" },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setPeriod(item.key as PeriodType)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              period === item.key
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Printable Report Title block */}
      <div className="hidden print:block text-slate-900 border-b pb-4 mb-4 font-sans print-area">
        <h1 className="text-xl font-bold">{workspace.namaToko.toUpperCase()}</h1>
        <p className="text-xs">{language === "id" ? "Laporan Keuangan Periodik: " : "Periodic Financial Report: "} <strong>{getTranslatedPeriod(period)}</strong></p>
        <p className="text-[10px] text-slate-500">{language === "id" ? "Tanggal Cetak: " : "Printed Date: "} {new Date().toLocaleString(language === "id" ? "id-ID" : "en-US")}</p>
      </div>

      {/* Grid Stats Block */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:text-black">
        {/* Omset */}
        <div className="bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-blue-500/10 text-[#3B82F6] print:text-blue-600 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 print:text-slate-600 uppercase font-medium">{t.reports.totalRevenue}</p>
            <p className="text-lg font-mono font-bold text-slate-205 print:text-black mt-0.5">
              Rp {totalOmset.toLocaleString("id-ID")}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{periodTxs.length} {language === "id" ? "transaksi sukses" : "sales successful"}</p>
          </div>
        </div>

        {/* HPP cost */}
        <div className="bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-rose-500/10 text-rose-500 print:text-rose-600 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 print:text-slate-600 uppercase font-medium">{language === "id" ? "Total Modal HPP" : "Cost HPP Carbon"}</p>
            <p className="text-lg font-mono font-bold text-slate-205 print:text-black mt-0.5">
              Rp {totalModal.toLocaleString("id-ID")}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{language === "id" ? "Harga Pokok Penjualan" : "Acquisition HPP cost"}</p>
          </div>
        </div>

        {/* Laba Bersih */}
        <div className="bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-[#22C55E] print:text-emerald-600 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 print:text-slate-600 uppercase font-medium">{t.reports.netProfit}</p>
            <p className="text-lg font-mono font-bold text-emerald-400 print:text-emerald-750 mt-0.5">
              Rp {totalKeuntungan.toLocaleString("id-ID")}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Margin: {totalOmset > 0 ? ((totalKeuntungan / totalOmset) * 100).toFixed(1) : 0}%</p>
          </div>
        </div>

        {/* Kasbon Piutang */}
        <div className="bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-500 print:text-amber-600 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 print:text-slate-600 uppercase font-medium">{language === "id" ? "Kasbon Baru Terbit" : "New Debt Issued"}</p>
            <p className="text-lg font-mono font-bold text-amber-500 print:text-amber-705 mt-0.5">
              Rp {totalKasbon.toLocaleString("id-ID")}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{language === "id" ? "Hutang baru dicatatkan" : "Credits given in period"}</p>
          </div>
        </div>
      </div>

      {/* Rows lists: Top sold goods & details table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:text-black">
        {/* Left Column: Top sold items */}
        <div className="lg:col-span-5 bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40">
          <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350 print:text-slate-800 mb-4 flex items-center gap-2">
            <Award className="w-4.5 h-4.5 text-amber-400" />
            <span>{language === "id" ? `Katalog Barang Terlaris (${getTranslatedPeriod(period)})` : `Best Selling Products (${getTranslatedPeriod(period)})`}</span>
          </h3>

          {topItems.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#64748B] italic">
              {t.reports.noTransactions}
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {topItems.map((it, idx) => (
                <div key={idx} className="p-3 bg-[#0F172A]/40 print:bg-slate-50 rounded-xl border border-[#334155]/10 print:border-slate-205 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-blue-500/10 text-[#3B82F6] font-bold font-display rounded flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-slate-105 print:text-slate-900 truncate max-w-[124px]">{it.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 font-mono">{it.qty} {language === "id" ? "Pcs Terjual" : "pcs sold"}</p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-slate-300 print:text-slate-700">
                    <p className="font-bold">Rp {it.revenue.toLocaleString("id-ID")}</p>
                    <p className="text-[10px] text-emerald-450 print:text-emerald-700">{language === "id" ? "Untung:" : "Profit:"} Rp {it.profit.toLocaleString("id-ID")}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Transactions breakdown list */}
        <div className="lg:col-span-7 bg-[#1E293B] print:bg-white print:border p-5 rounded-2xl border border-[#334155]/40">
          <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350 print:text-slate-800 mb-4 flex items-center gap-2">
            <BarChart2 className="w-4.5 h-4.5 text-[#3B82F6]" />
            <span>{t.reports.transactionHistory} ({getTranslatedPeriod(period)})</span>
          </h3>

          {periodTxs.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#64748B] border border-dashed border-[#334155]/30 rounded-xl">
              {t.reports.noTransactions}
            </div>
          ) : (
            <div className="overflow-x-auto text-[11px] max-h-[300px] overflow-y-auto pr-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#334155]/40 text-[#64748B] font-bold uppercase text-[9px] tracking-wider">
                    <th className="pb-2">{language === "id" ? "Waktu" : "Hour"}</th>
                    <th className="pb-2">ID</th>
                    <th className="pb-2">{language === "id" ? "Item Terbeli" : "Bought Items"}</th>
                    <th className="pb-2 text-center">{language === "id" ? "Jenis" : "Type"}</th>
                    <th className="pb-2 text-right pr-1">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {periodTxs.map((tx) => {
                    const desc = tx.items.map((i) => `${i.nama} (${i.qty})`).join(", ");
                    return (
                      <tr key={tx.id} className="border-b border-[#334155]/20 hover:bg-[#0F172A]/10 transition-colors">
                        <td className="py-2.5 font-mono text-slate-450 print:text-slate-650">
                          {new Date(tx.tanggal).toLocaleTimeString(language === "id" ? "id-ID" : "en-US", { hour12: false })}
                        </td>
                        <td className="py-2.5 font-mono text-slate-350 print:text-slate-800">{tx.id.substring(3)}</td>
                        <td className="py-2.5 text-slate-205 print:text-slate-900 font-medium">
                          <p className="truncate max-w-[180px]" title={desc}>{desc}</p>
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                            tx.jenis === "KASBON" 
                              ? "bg-amber-500/10 text-amber-500 font-extrabold" 
                              : "bg-emerald-500/10 text-[#22C55E]"
                          }`}>
                            {tx.jenis === "KASBON" ? t.reports.kasbonSuf : t.reports.cashSuf}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold text-slate-100 print:text-black pr-1">
                          Rp {tx.total.toLocaleString("id-ID")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
