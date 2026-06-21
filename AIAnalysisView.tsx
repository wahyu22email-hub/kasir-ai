import React, { useState, useEffect } from "react";
import { WorkspaceData, AuthSession, AIAnalysisResult } from "../types";
import { Sparkles, RefreshCw, TrendingUp, AlertTriangle, ShieldCheck } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { useLanguage } from "../contexts/LanguageContext";

interface AIAnalysisViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
}

export default function AIAnalysisView({ workspace, session }: AIAnalysisViewProps) {
  const { language, t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [errorLocal, setErrorLocal] = useState("");

  const runAnalysis = async () => {
    setLoading(true);
    setErrorLocal("");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: workspace.items,
          transactions: workspace.transactions,
          kasbons: workspace.kasbons,
        }),
      });

      if (!response.ok) {
        throw new Error(language === "id" ? "Koneksi server terputus saat analisis." : "Server connection lost during analysis.");
      }

      const data = await response.json();
      setAnalysis(data);

      logActivityToWorkspace(workspace.emailOwner, session.nama, "Melakukan analisis usaha cerdas dengan KASIR AI");
    } catch (err: any) {
      console.error(err);
      setErrorLocal(err.message || (language === "id" ? "Gagal menghubungi modul analisis AI." : "Failed to contact Gemini modules."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-5.5 h-5.5 text-blue-500 animate-pulse" />
            <span>{t.aiAnalyst.title}</span>
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">{t.aiAnalyst.subTitle}</p>
        </div>
        <button
          onClick={runAnalysis}
          disabled={loading}
          className="px-4 py-2.5 bg-[#3B82F6] hover:bg-[#2563EB] disabled:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? (language === "id" ? "Menganalisis..." : "Analyzing...") : (language === "id" ? "Analisis Ulang Toko" : "Re-Analyze Store")}</span>
        </button>
      </div>

      {loading ? (
        /* Loading Screen Animation */
        <div className="flex flex-col items-center justify-center py-24 bg-[#1E293B]/40 rounded-2xl border border-[#334155]/20 text-center">
          <div className="relative flex items-center justify-center w-16 h-16 bg-blue-500/10 rounded-full mb-6">
            <Sparkles className="w-8 h-8 text-[#3B82F6] animate-pulse" />
            <span className="absolute w-full h-full rounded-full border-2 border-[#3B82F6]/30 border-t-transparent animate-spin"></span>
          </div>

          <h3 className="text-md font-display font-semibold text-slate-200">{t.aiAnalyst.generatingAnalysis}</h3>
          <p className="text-xs text-slate-400 mt-2 max-w-sm px-4">
            {language === "id"
              ? "Kami sedang memetakan omset HPP, memprediksi sisa stok di rak, dan menganalisis buku pinjaman pelanggan Anda agar modal berputar sehat."
              : "We are processing stock indices, predicting residual inventory shelf periods, and examining client credit limits to secure cashflow."}
          </p>

          <div className="mt-6 flex flex-col gap-1.5 text-[10.5px] text-slate-500 font-mono">
            <div className="flex items-center gap-2 justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span>{language === "id" ? "Memproses database transaksi lokal..." : "Parsing transaction ledgers..."}</span>
            </div>
            <span>{language === "id" ? "Mengirim data aman ke sub-sistem Gemini..." : "Sending secure context to Gemini..."}</span>
          </div>
        </div>
      ) : errorLocal ? (
        /* Error Screen */
        <div className="p-5 bg-rose-950/20 border border-rose-500/20 rounded-xl text-xs text-rose-350">
          <p className="font-semibold text-rose-400 mb-1">{language === "id" ? "Terjadi Kendala" : "Encountered issue"}</p>
          {errorLocal}
          <button
            onClick={runAnalysis}
            className="mt-3 block text-[#3B82F6] hover:underline font-bold"
          >
            {language === "id" ? "Silakan Coba Lagi" : "Retry Action"}
          </button>
        </div>
      ) : analysis ? (
        /* Rendered AI Analytical Dashboard grid layout */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-12">
          
          {/* Main Column Left (cols 8) */}
          <div className="md:col-span-8 space-y-6">
            {/* Box 1: Economic summaries */}
            <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm">
              <h3 className="text-sm font-display font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-1.5">
                <ShieldCheck className="w-4.5 h-4.5 text-[#3B82F6]" />
                <span>{language === "id" ? "Ringkasan Usaha" : "Business Summary"}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#0F172A]/50 p-4 rounded-xl border border-[#334155]/20">
                  <span className="text-[10px] uppercase font-bold text-[#3B82F6] tracking-widest">{t.aiAnalyst.summaries.todaySummary}</span>
                  <p className="text-slate-205 mt-2 leading-relaxed">{analysis.ringkasanHariIni}</p>
                </div>
                <div className="bg-[#0F172A]/50 p-4 rounded-xl border border-[#334155]/20">
                  <span className="text-[10px] uppercase font-bold text-[#22C55E] tracking-widest">{t.aiAnalyst.summaries.monthSummary}</span>
                  <p className="text-slate-205 mt-2 leading-relaxed">{analysis.ringkasanBulanIni}</p>
                </div>
              </div>
            </div>

            {/* Box 2: Inventory Items forecasting */}
            <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm">
              <h3 className="text-sm font-display font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-1.5">
                <TrendingUp className="w-4.5 h-4.5 text-emerald-400 animate-pulse" />
                <span>{language === "id" ? "Performa Katalog & Ramalan Stok" : "Catalog Analysis & Stock Projection"}</span>
              </h3>
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-[#0F172A]/40 rounded-xl border border-[#334155]/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-500 block">{t.aiAnalyst.analysisCards.topSeller}</span>
                    <p className="text-slate-200 mt-1 font-semibold">{analysis.barangTerlaris}</p>
                  </div>
                  <div className="sm:border-x border-[#334155]/20 sm:px-3">
                    <span className="text-[10px] text-slate-500 block">{t.aiAnalyst.analysisCards.mostProfitable}</span>
                    <p className="text-slate-200 mt-1 font-semibold">{analysis.barangMenguntungkan}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">{t.aiAnalyst.analysisCards.slowMoving}</span>
                    <p className="text-slate-200 mt-1 font-semibold">{analysis.barangJarangTerjual}</p>
                  </div>
                </div>

                <div className="p-4 bg-rose-955/10 border border-rose-500/10 rounded-xl text-xs text-slate-300">
                  <span className="text-[10px] font-bold text-rose-455 uppercase block mb-1">{t.aiAnalyst.analysisCards.stockAlert}</span>
                  <p className="leading-relaxed">{analysis.prediksiStokHabis}</p>
                </div>
              </div>
            </div>

            {/* Box 3: Kasbon bookkeeping warnings */}
            <div className="bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm">
              <h3 className="text-sm font-display font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-1.5">
                <AlertTriangle className="w-4.5 h-4.5 text-amber-500" />
                <span>{language === "id" ? "Analisis Piutang Kasbon" : "Debt Assessment & Collection Tracking"}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-[#0F172A]/30 rounded-xl border border-[#334155]/10">
                  <span className="text-[10px] text-slate-505 block uppercase font-bold tracking-wider">{t.aiAnalyst.analysisCards.biggestDebtor}</span>
                  <p className="text-slate-200 mt-2 leading-relaxed">{analysis.kasbonTerbesar}</p>
                </div>
                <div className="p-4 bg-amber-955/10 border border-amber-500/10 rounded-xl">
                  <span className="text-[10px] text-amber-500 font-bold block uppercase tracking-wider">{t.aiAnalyst.analysisCards.maxDebtorCustomer}</span>
                  <p className="text-slate-350 mt-2 leading-relaxed">{analysis.pelangganHutangTerbesar}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (cols 4): Recommendations list cards */}
          <div className="md:col-span-4 space-y-6">
            <div className="bg-gradient-to-b from-[#1E293B] to-[#0F172A] p-5 rounded-2xl border border-[#334155]/40 text-sm h-full">
              <div className="flex items-center gap-2 mb-6 text-indigo-400">
                <Sparkles className="w-5 h-5" />
                <span className="font-display font-semibold uppercase tracking-wider text-xs">{language === "id" ? "Rencana Tindak Lanjut" : "Actionable Steps Recommendation"}</span>
              </div>

              <div className="space-y-6 text-xs leading-relaxed">
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest block">{t.aiAnalyst.summaries.salesAnalysis}</span>
                  <p className="text-slate-300">{analysis.analisisPenjualan}</p>
                </div>

                <div className="border-t border-[#334155]/30 pt-4 space-y-2">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-widest block">{t.aiAnalyst.summaries.profitAnalysis}</span>
                  <p className="text-slate-300">{analysis.analisisKeuntungan}</p>
                </div>

                <div className="border-t border-[#334155]/30 pt-4 bg-slate-900/40 p-3 rounded-xl border border-[#334155]/20 space-y-2">
                  <span className="text-[10px] uppercase font-bold text-[#3B82F6] tracking-widest block">{t.aiAnalyst.summaries.aiRecommendation}</span>
                  <p className="text-white font-medium">{analysis.rekomendasiAI}</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="text-center py-20 bg-[#1E293B]/20 rounded-xl border border-[#334155]/20 text-xs text-slate-500">
          {language === "id" ? "Klik tombol Analis Toko di atas untuk meluncurkan sistem analis KASIR AI." : "Click the Re-Analyze button above to retrieve real-time smart parameters."}
        </div>
      )}
    </div>
  );
}
