import React, { useState } from "react";
import { WorkspaceData, AuthSession, BarangMasukLog } from "../types";
import { PlusCircle, Search, History, ArrowDownCircle, Coins, ChevronRight } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { useLanguage } from "../contexts/LanguageContext";

interface StockInViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onUpdateWorkspace: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export default function StockInView({ workspace, session, onUpdateWorkspace }: StockInViewProps) {
  const { language, t } = useLanguage();
  const [selectedItemId, setSelectedItemId] = useState("");
  const [jumlahMasuk, setJumlahMasuk] = useState(0);
  const [hargaModalBaru, setHargaModalBaru] = useState(0);
  const [searchHistory, setSearchHistory] = useState("");

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Permissions: PEMILIK and ADMIN are allowed to restock. KASIR is not!
  const hasInwardPermission = session.role === "PEMILIK" || session.role === "ADMIN";

  const handleSelectChange = (itemId: string) => {
    setSelectedItemId(itemId);
    const item = workspace.items.find((it) => it.id === itemId);
    if (item) {
      setHargaModalBaru(item.hargaModal);
    }
  };

  const handleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setErrorMessage("");

    if (!selectedItemId) {
      setErrorMessage(language === "id" ? "Silakan pilih barang terlebih dahulu!" : "Please select product first!");
      return;
    }

    if (jumlahMasuk <= 0) {
      setErrorMessage(t.stockIn.invalidQtyError);
      return;
    }

    if (hargaModalBaru <= 0) {
      setErrorMessage(t.stockIn.invalidCostError);
      return;
    }

    const item = workspace.items.find((it) => it.id === selectedItemId);
    if (!item) {
      setErrorMessage(language === "id" ? "Barang tidak valid!" : "Invalid product!");
      return;
    }

    const timestamp = new Date().toISOString();
    const logId = `IN-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

    const newLog: BarangMasukLog = {
      id: logId,
      barangId: selectedItemId,
      namaBarang: item.nama,
      jumlahMasuk,
      hargaModal: hargaModalBaru,
      tanggal: timestamp,
    };

    onUpdateWorkspace((prev) => {
      // 1. Update the quantities in the master catalog
      const nextItems = prev.items.map((it) => {
        if (it.id === selectedItemId) {
          return {
            ...it,
            stok: it.stok + jumlahMasuk,
            hargaModal: hargaModalBaru,
            tanggalDiubah: timestamp,
          };
        }
        return it;
      });

      // 2. Append to inward logs
      const nextLogs = [newLog, ...(prev.barangMasuk || [])];

      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Stok masuk: '${item.nama}' sejumlah +${jumlahMasuk} unit`);
      }, 50);

      return {
        ...prev,
        items: nextItems,
        barangMasuk: nextLogs,
      };
    });

    setMessage(
      language === "id"
        ? `Stok '${item.nama}' berhasil ditambah +${jumlahMasuk} pcs!`
        : `Stock level of '${item.nama}' successfully added +${jumlahMasuk} pcs!`
    );
    
    // Clear forms
    setSelectedItemId("");
    setJumlahMasuk(0);
    setHargaModalBaru(0);
  };

  // Filter inward logs search
  const filteredLogs = (workspace.barangMasuk || []).filter((log) => {
    return (
      log.namaBarang.toLowerCase().includes(searchHistory.toLowerCase()) ||
      log.barangId.toLowerCase().includes(searchHistory.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-display font-semibold text-white">{t.stockIn.title}</h2>
        <p className="text-slate-400 text-xs mt-0.5">{t.stockIn.subTitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Input Panel */}
        <div className="lg:col-span-1 bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm h-fit">
          <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#3B82F6]" />
            <span>{language === "id" ? "Form Barang Masuk" : "Stock Inflow Form"}</span>
          </h3>

          {!hasInwardPermission ? (
            <div className="p-4 bg-amber-950/20 border border-amber-500/20 rounded-xl text-slate-350 text-xs leading-relaxed">
              <p className="font-semibold text-amber-400 mb-1">{t.common.unauthorized}</p>
              {language === "id"
                ? "Hanya akun peran PEMILIK atau ADMIN yang memiliki wewenang untuk memasukkan barang baru atau merestock barang dagangan."
                : "Only users with roles of OWNER or ADMIN have the authority to manage stock inflows or restock items."}
            </div>
          ) : (
            <form onSubmit={handleRestock} className="space-y-4">
              {message && (
                <div className="p-3 bg-emerald-950/30 border border-emerald-500/30 text-emerald-205 text-xs rounded-lg">
                  {message}
                </div>
              )}
              {errorMessage && (
                <div className="p-3 bg-red-950/30 border border-red-500/30 text-red-200 text-xs rounded-lg">
                  {errorMessage}
                </div>
              )}

              {/* Goods Selector */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">{t.stockIn.selectProduct} *</label>
                {workspace.items.length === 0 ? (
                  <div className="text-xs text-rose-450 p-2 bg-rose-950/10 rounded border border-rose-500/10">
                    {language === "id"
                      ? "Belum ada barang di Master. Silakan tambahkan barang di tab Master terlebih dahulu."
                      : "No products in database yet. Please populate master catalogue first."}
                  </div>
                ) : (
                  <select
                    className="w-full px-3 py-2.5 bg-[#0F172A] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6] text-xs"
                    value={selectedItemId}
                    onChange={(e) => handleSelectChange(e.target.value)}
                    required
                  >
                    <option value="">-- {language === "id" ? "Pilih Barang" : "Choose Product"} --</option>
                    {workspace.items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.nama} ({language === "id" ? "Stok: " : "Stock: "} {it.stok})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Quantity */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-404 block mb-1">{t.stockIn.incomingQty} *</label>
                <div className="relative">
                  <ArrowDownCircle className="absolute left-3 top-3 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="number"
                    min="1"
                    className="w-full pl-10 pr-4 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white font-mono text-xs text-right"
                    placeholder={language === "id" ? "Masukkan jumlah" : "Enter qty"}
                    value={jumlahMasuk === 0 ? "" : jumlahMasuk}
                    onChange={(e) => setJumlahMasuk(Math.max(0, parseInt(e.target.value) || 0))}
                    required
                  />
                </div>
              </div>

              {/* HPP buying price update */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-404 block mb-1">{t.stockIn.actualCost}</label>
                <div className="relative">
                  <Coins className="absolute left-3 top-3 w-4.5 h-4.5 text-slate-505" />
                  <input
                    type="number"
                    min="0"
                    className="w-full pl-10 pr-4 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white font-mono text-xs text-right"
                    placeholder="Harga kulakan"
                    value={hargaModalBaru === 0 ? "" : hargaModalBaru}
                    onChange={(e) => setHargaModalBaru(Math.max(0, parseInt(e.target.value) || 0))}
                  />
                  <p className="text-[10px] text-slate-500 mt-1">{t.stockIn.actualCostSub}</p>
                </div>
              </div>

              <button
                type="submit"
                disabled={workspace.items.length === 0}
                className="w-full py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-xl font-bold transition flex items-center justify-center gap-2 text-xs uppercase tracking-wider shadow-md hover:shadow-emerald-500/10 cursor-pointer disabled:opacity-50"
              >
                <span>{t.stockIn.recordStockIcon}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Right Column: History List */}
        <div className="lg:col-span-2 bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
            <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <History className="w-5 h-5 text-slate-505" />
              <span>{t.stockIn.activityHistory}</span>
            </h3>
            
            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                className="w-full pl-8 pr-2 py-1.5 bg-[#0F172A] border border-[#334155] rounded-md text-white text-[11px] placeholder-slate-650 focus:outline-none"
                placeholder={t.stockIn.searchPlaceholder}
                value={searchHistory}
                onChange={(e) => setSearchHistory(e.target.value)}
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="text-center py-16 text-slate-505 text-xs border border-[#334155]/20 rounded-xl bg-[#0F172A]/20">
              {t.stockIn.noHistory}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#334155]/40 text-slate-400">
                    <th className="pb-3 pt-1 pl-1 font-semibold">{t.common.date}</th>
                    <th className="pb-3 pt-1 font-semibold">{language === "id" ? "Nama Barang" : "Product Details"}</th>
                    <th className="pb-3 pt-1 text-right font-semibold">{language === "id" ? "Harga Modal" : "Unit Cost"}</th>
                    <th className="pb-3 pt-1 text-right font-semibold">{t.cashier.qty}</th>
                    <th className="pb-3 pt-1 text-right pr-2 font-semibold">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => {
                    const totalCost = log.jumlahMasuk * log.hargaModal;
                    const dateFormatted = new Date(log.tanggal).toLocaleDateString(language === "id" ? "id-ID" : "en-US", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                    return (
                      <tr key={log.id} className="border-b border-[#334155]/20 hover:bg-[#0F172A]/20 transition-colors">
                        <td className="py-2.5 pl-1 font-mono text-slate-500">{dateFormatted}</td>
                        <td className="py-2.5 font-medium text-white">
                          <div>
                            <p className="truncate max-w-[180px]">{log.namaBarang}</p>
                            <p className="text-[10px] text-slate-505 font-mono italic">{log.barangId}</p>
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono text-slate-350">
                          Rp {log.hargaModal.toLocaleString("id-ID")}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#22C55E]">
                          +{log.jumlahMasuk.toLocaleString("id-ID")}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-slate-105 pr-2">
                          Rp {totalCost.toLocaleString("id-ID")}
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
