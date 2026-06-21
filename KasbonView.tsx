import React, { useState } from "react";
import { WorkspaceData, AuthSession, Kasbon, CicilanLog, KasbonStatus } from "../types";
import { Search, ChevronDown, CheckCircle, Trash2, PiggyBank, History, AlertCircle, RefreshCw } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { motion } from "motion/react";
import { useLanguage } from "../contexts/LanguageContext";

interface KasbonViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onUpdateWorkspace: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export default function KasbonView({ workspace, session, onUpdateWorkspace }: KasbonViewProps) {
  const { language, t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"AKTIF" | "BELUM BAYAR" | "CICILAN" | "LUNAS" | "DIHAPUS">("AKTIF");
  
  // Selected Kasbon for installments / details
  const [selectedKasbonId, setSelectedKasbonId] = useState<string | null>(null);
  
  // Installment input states
  const [bayarNominal, setBayarNominal] = useState(0);
  const [installError, setInstallError] = useState("");
  const [installSuccess, setInstallSuccess] = useState("");

  const kasbonsList = workspace.kasbons || [];

  // Filter kasbons
  const filteredKasbons = kasbonsList.filter((kb) => {
    const matchesSearch = kb.namaPelanggan.toLowerCase().includes(searchTerm.toLowerCase()) || kb.id.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Status routing
    if (statusFilter === "AKTIF") {
      return matchesSearch && (kb.status === "BELUM BAYAR" || kb.status === "CICILAN");
    }
    return matchesSearch && kb.status === statusFilter;
  });

  const handlePayInstallment = (e: React.FormEvent, kb: Kasbon) => {
    e.preventDefault();
    setInstallError("");
    setInstallSuccess("");

    if (bayarNominal <= 0) {
      setInstallError(language === "id" ? "Nominal pembayaran harus lebih besar dari Rp 0!" : "Payment must be larger than Rp 0!");
      return;
    }

    if (bayarNominal > kb.sisaHutang) {
      setInstallError(
        language === "id"
          ? `Gagal! Pembayaran Rp ${bayarNominal.toLocaleString("id-ID")} melebihi sisa hutang Rp ${kb.sisaHutang.toLocaleString("id-ID")}`
          : `Failed! Payment of Rp ${bayarNominal.toLocaleString("id-ID")} exceeds main debt of Rp ${kb.sisaHutang.toLocaleString("id-ID")}`
      );
      return;
    }

    const timestamp = new Date().toISOString();
    const cicilanId = `CC-${Math.floor(100000 + Math.random() * 900000)}`;

    const newLog: CicilanLog = {
      id: cicilanId,
      nominalBayar: bayarNominal,
      tanggalBayar: timestamp,
    };

    onUpdateWorkspace((prev) => {
      const nextKasbons = prev.kasbons.map((k) => {
        if (k.id === kb.id) {
          const nextTotalDibayar = k.totalDibayar + bayarNominal;
          const nextSisaHutang = Math.max(0, k.totalHutang - nextTotalDibayar);
          const nextStatus: KasbonStatus = nextSisaHutang === 0 ? "LUNAS" : "CICILAN";

          return {
            ...k,
            totalDibayar: nextTotalDibayar,
            sisaHutang: nextSisaHutang,
            status: nextStatus,
            riwayatCicilan: [...k.riwayatCicilan, newLog],
          };
        }
        return k;
      });

      setTimeout(() => {
        const isCompleted = kb.sisaHutang - bayarNominal === 0;
        const aktivitas = isCompleted
          ? `Pelunasan Kasbon ${kb.id} oleh ${kb.namaPelanggan} sebesar Rp ${bayarNominal.toLocaleString("id-ID")} (Status: LUNAS)`
          : `Pembayaran Cicilan kasbon ${kb.id} oleh ${kb.namaPelanggan} sebesar Rp ${bayarNominal.toLocaleString("id-ID")}`;
        logActivityToWorkspace(prev.emailOwner, session.nama, aktivitas);
      }, 50);

      return { ...prev, kasbons: nextKasbons };
    });

    setInstallSuccess(t.kasbon.paymentSuccess);
    setBayarNominal(0);
    
    // Auto collapse after timeout if lunas
    if (kb.sisaHutang - bayarNominal === 0) {
      setTimeout(() => {
        setSelectedKasbonId(null);
        setInstallSuccess("");
      }, 1500);
    }
  };

  const handleDeleteKasbon = (kb: Kasbon) => {
    const confMsg = language === "id"
      ? `Sistem mendeteksi penghapusan data Kasbon '${kb.id}' milik '${kb.namaPelanggan}'. Apakah Anda benar-benar yakin?`
      : `System detected deletion of Kasbon '${kb.id}' under client '${kb.namaPelanggan}'. Confirm action?`;

    if (!window.confirm(confMsg)) {
      return;
    }

    const timestamp = new Date().toISOString();

    onUpdateWorkspace((prev) => {
      const nextKasbons = prev.kasbons.map((k) => {
        if (k.id === kb.id) {
          return {
            ...k,
            status: "DIHAPUS" as KasbonStatus,
            riwayatPenghapusan: {
              tanggal: timestamp,
              pengguna: session.nama,
            },
          };
        }
        return k;
      });

      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Menghapus kasbon ${kb.id} milik ${kb.namaPelanggan} (Disimpan ke arsip sampah)`);
      }, 50);

      return { ...prev, kasbons: nextKasbons };
    });

    setSelectedKasbonId(null);
  };

  const handleRestoreKasbon = (kb: Kasbon) => {
    onUpdateWorkspace((prev) => {
      const nextKasbons = prev.kasbons.map((k) => {
        if (k.id === kb.id) {
          const statusResult: KasbonStatus = k.sisaHutang === 0 ? "LUNAS" : k.totalDibayar > 0 ? "CICILAN" : "BELUM BAYAR";
          return {
            ...k,
            status: statusResult,
            riwayatPenghapusan: undefined,
          };
        }
        return k;
      });

      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Memulihkan kembali arsip kasbon ${kb.id} milik ${kb.namaPelanggan}`);
      }, 50);

      return { ...prev, kasbons: nextKasbons };
    });
  };

  const formattedStatus = (status: string) => {
    switch (status) {
      case "BELUM BAYAR": return t.kasbon.statusBelumBayar;
      case "CICILAN": return t.kasbon.statusCicilan;
      case "LUNAS": return t.kasbon.statusLunas;
      case "DIHAPUS": return t.kasbon.statusDihapus;
      default: return status;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-display font-semibold text-white">{t.kasbon.title}</h2>
        <p className="text-slate-400 text-xs mt-0.5">{t.kasbon.subTitle}</p>
      </div>

      {/* Grid Filter and Searching */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Search */}
        <div className="md:col-span-4 relative">
          <Search className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-500" />
          <input
            type="text"
            className="w-full pl-10 pr-4 py-2 bg-[#1E293B] border border-[#334155]/60 rounded-xl text-[#F8FAFC] placeholder-slate-505 text-xs focus:outline-none"
            placeholder={t.kasbon.searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Tab Filter Router */}
        <div className="md:col-span-8 flex flex-wrap gap-1 bg-[#1E293B]/60 p-1 rounded-xl border border-[#334155]/40 text-xs text-slate-300 w-fit">
          {[
            { filter: "AKTIF", label: language === "id" ? "Aktif" : "Active" },
            { filter: "BELUM BAYAR", label: t.kasbon.statusBelumBayar },
            { filter: "CICILAN", label: language === "id" ? "Cicilan" : "Installment" },
            { filter: "LUNAS", label: t.kasbon.statusLunas },
            { filter: "DIHAPUS", label: language === "id" ? "Arsip Sampah" : "Trash / Archive" },
          ].map((tab) => (
            <button
              key={tab.filter}
              onClick={() => {
                setStatusFilter(tab.filter as any);
                setSelectedKasbonId(null);
              }}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer select-none ${
                statusFilter === tab.filter
                  ? "bg-[#3B82F6] text-white font-bold"
                  : "hover:text-white hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Kasbon Content Lists row */}
      {filteredKasbons.length === 0 ? (
        <div className="text-center py-20 bg-[#1E293B]/20 rounded-xl border border-[#334155]/20 text-xs text-slate-505">
          {statusFilter === "DIHAPUS" ? t.kasbon.emptyStateArchive : t.kasbon.emptyStateActive}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Kasbons Table list (cols 7) */}
          <div className="lg:col-span-7 bg-[#1E293B] p-4 rounded-xl border border-[#334155]/40 h-fit">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#334155]/40 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="pb-3 pl-1">No. Kasbon</th>
                    <th className="pb-3">{language === "id" ? "Nama Pelanggan" : "Customer Name"}</th>
                    <th className="pb-3 text-right">{language === "id" ? "Total Hutang" : "Total Debt"}</th>
                    <th className="pb-3 text-right">{language === "id" ? "Sisa Hutang" : "Residual"}</th>
                    <th className="pb-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKasbons.map((kb) => {
                    const isSelected = selectedKasbonId === kb.id;
                    return (
                      <tr
                        key={kb.id}
                        onClick={() => {
                          setSelectedKasbonId(kb.id);
                          setInstallError("");
                          setInstallSuccess("");
                        }}
                        className={`border-b border-[#334155]/20 hover:bg-[#0F172A]/30 transition duration-200 cursor-pointer ${
                          isSelected ? "bg-blue-500/10 hover:bg-blue-500/15 font-semibold" : ""
                        }`}
                      >
                        <td className="py-3 pl-1 font-mono text-slate-400">{kb.id}</td>
                        <td className="py-3">
                          <p className="text-slate-200 truncate max-w-[150px]">{kb.namaPelanggan}</p>
                          <p className="text-[10px] text-slate-500 font-sans mt-0.5">
                            {new Date(kb.tanggalKasbon).toLocaleDateString(language === "id" ? "id-ID" : "en-US")}
                          </p>
                        </td>
                        <td className="py-3 text-right font-mono text-slate-450">
                          Rp {kb.totalHutang.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 text-right font-mono font-bold text-white">
                          Rp {kb.sisaHutang.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              kb.status === "BELUM BAYAR"
                                ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                : kb.status === "CICILAN"
                                ? "bg-amber-500/10 text-amber-550 border border-amber-500/20"
                                : kb.status === "LUNAS"
                                ? "bg-emerald-500/10 text-[#22C55E] border border-emerald-500/20"
                                : "bg-slate-700/20 text-slate-400 border border-slate-700/30"
                            }`}
                          >
                            {formattedStatus(kb.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sidebar Detail (cols 5) */}
          <div className="lg:col-span-5 space-y-4">
            {selectedKasbonId ? (
              (() => {
                const selectedKb = kasbonsList.find((k) => k.id === selectedKasbonId)!;
                if (!selectedKb) return null;
                const isDihapus = selectedKb.status === "DIHAPUS";

                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-[#1E293B] p-5 rounded-xl border border-[#334155]/40 text-sm"
                  >
                    <div className="flex justify-between items-start mb-4 pb-2 border-b border-[#334155]/30">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">{t.kasbon.debtDetail}</span>
                        <h4 className="text-md font-bold text-white mt-0.5">{selectedKb.namaPelanggan}</h4>
                        <p className="text-[10px] text-slate-505">{selectedKb.id}</p>
                      </div>
                      {!isDihapus ? (
                        <button
                          onClick={() => handleDeleteKasbon(selectedKb)}
                          className="p-2 bg-rose-950/20 text-rose-400 hover:bg-rose-500/25 hover:text-rose-200 rounded-lg transition cursor-pointer"
                          title={t.kasbon.deleteKasbon}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRestoreKasbon(selectedKb)}
                          className="px-2.5 py-1.5 bg-emerald-950/20 text-[#22C55E] hover:bg-emerald-500/20 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{t.kasbon.restoreKasbon}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4 bg-[#0F172A]/40 p-3 rounded-lg border border-[#334155]/20 font-mono text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 font-sans block">{language === "id" ? "Total Pinjaman" : "Initial borrowing"}</span>
                        <p className="font-semibold text-slate-200 mt-0.5">Rp {selectedKb.totalHutang.toLocaleString("id-ID")}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 font-sans block">{language === "id" ? "Telah Dibayar" : "Fully paid"}</span>
                        <p className="font-semibold text-[#22C55E] mt-0.5">Rp {selectedKb.totalDibayar.toLocaleString("id-ID")}</p>
                      </div>
                      {isDihapus && selectedKb.riwayatPenghapusan && (
                        <div className="col-span-2 pt-2 border-t border-[#334155]/20 text-[10px] text-rose-400 font-sans">
                          {language === "id" 
                            ? `Dihapus pada ${new Date(selectedKb.riwayatPenghapusan.tanggal).toLocaleString("id-ID")} oleh ${selectedKb.riwayatPenghapusan.pengguna}`
                            : `Archived on ${new Date(selectedKb.riwayatPenghapusan.tanggal).toLocaleString("en-US")} by ${selectedKb.riwayatPenghapusan.pengguna}`
                          }
                        </div>
                      )}
                    </div>

                    {/* Installments History ledger */}
                    <div className="mb-4">
                      <h5 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                        <History className="w-3.5 h-3.5" />
                        <span>{t.kasbon.paymentHistory}</span>
                      </h5>
                      {selectedKb.riwayatCicilan.length === 0 ? (
                        <p className="text-[11px] text-slate-505 italic">{t.kasbon.noPayments}</p>
                      ) : (
                        <div className="space-y-1.5 max-h-[110px] overflow-y-auto pr-1">
                          {selectedKb.riwayatCicilan.map((lh, idx) => (
                            <div key={idx} className="flex justify-between items-center bg-[#0F172A]/20 p-2 rounded border border-[#334155]/10 text-xs">
                              <span className="text-slate-400 text-[10.5px]">
                                {new Date(lh.tanggalBayar).toLocaleDateString(language === "id" ? "id-ID" : "en-US", { day: "2-digit", month: "short" })}
                              </span>
                              <span className="font-mono font-bold text-emerald-400 text-[11px]">
                                + Rp {lh.nominalBayar.toLocaleString("id-ID")}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Pay Cicilan Form */}
                    {!isDihapus && selectedKb.sisaHutang > 0 && (
                      <div className="pt-4 border-t border-[#334155]/30">
                        <h5 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                          <PiggyBank className="w-4 h-4 text-[#3B82F6]" />
                          <span>{t.kasbon.addPayment}</span>
                        </h5>

                        {installError && <p className="text-xs text-rose-450 mb-2 bg-rose-950/20 border border-rose-500/10 p-2 rounded">{installError}</p>}
                        {installSuccess && <p className="text-xs text-emerald-400 mb-2 bg-emerald-950/20 border border-emerald-500/10 p-2 rounded">{installSuccess}</p>}

                        <form onSubmit={(e) => handlePayInstallment(e, selectedKb)} className="space-y-3">
                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              className="w-full bg-[#0F172A] border border-[#334155] rounded-lg px-3 py-2 text-sm font-mono text-right text-white focus:outline-none focus:border-[#3B82F6]"
                              placeholder={language === "id" ? "Ketik nominal cicilan (Rp)..." : "Type payment amount (IDR)..."}
                              value={bayarNominal === 0 ? "" : bayarNominal}
                              onChange={(e) => setBayarNominal(Math.max(0, parseInt(e.target.value) || 0))}
                              required
                            />
                          </div>

                          <div className="flex gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setBayarNominal(selectedKb.sisaHutang)}
                              className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-305 rounded truncate cursor-pointer"
                            >
                              {language === "id" ? "Bayar Lunas (Pas)" : "Exact Dues (Full)"}
                            </button>
                            <button
                              type="submit"
                              className="flex-1 py-1.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>{t.kasbon.payBtn}</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </motion.div>
                );
              })()
            ) : (
              <div className="hidden lg:flex flex-col items-center justify-center py-20 bg-[#1E293B]/20 border border-dashed border-[#334155]/30 rounded-xl text-slate-500 text-xs">
                <AlertCircle className="w-7 h-7 text-slate-700 mb-2" />
                <span>{language === "id" ? "Pilih salah satu Kasbon untuk melihat rincian cicilan dan mencatat pelunasan" : "Please select an outstanding debt to view its logs and register payments."}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
