import React, { useState, useEffect } from "react";
import { AuthSession, WorkspaceData } from "./types";
import { getActiveSession, clearActiveSession, getWorkspace, saveWorkspace, generateAutoBackup } from "./db";
import { LayoutDashboard, ShoppingCart, Archive, PlusCircle, CreditCard, BarChart3, Sparkles, Settings, LogOut, User, Store } from "lucide-react";
import { useLanguage } from "./contexts/LanguageContext";

// Navigational Views Interfaces & components
import AuthView from "./components/AuthView";
import DashboardView from "./components/DashboardView";
import InventoryView from "./components/InventoryView";
import StockInView from "./components/StockInView";
import CashierView from "./components/CashierView";
import KasbonView from "./components/KasbonView";
import ReportsView from "./components/ReportsView";
import AIAnalysisView from "./components/AIAnalysisView";
import ProfileView from "./components/ProfileView";

type ViewTab = "DASHBOARD" | "KASIR" | "MASTER" | "BARANG_MASUK" | "KASBON" | "LAPORAN" | "AI_ANALYST" | "PENGATURAN";

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>("DASHBOARD");
  const { language, setLanguage, t } = useLanguage();

  // Load Active Session on init
  useEffect(() => {
    const active = getActiveSession();
    if (active) {
      setSession(active);
      const ws = getWorkspace(active.ownerEmail);
      if (ws) {
        setWorkspace(ws);
      }
    }
  }, []);

  // Update Workspace State and sync to persistent DB (with autobackups)
  const handleUpdateWorkspace = (updater: (prev: WorkspaceData) => WorkspaceData) => {
    if (!session || !workspace) return;
    
    setWorkspace((prev) => {
      if (!prev) return null;
      const next = updater(prev);
      saveWorkspace(session.ownerEmail, next);
      generateAutoBackup(next);
      return next;
    });
  };

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    const ws = getWorkspace(newSession.ownerEmail);
    if (ws) {
      setWorkspace(ws);
    }
    setActiveTab("DASHBOARD");
  };

  const handleLogout = () => {
    clearActiveSession();
    setSession(null);
    setWorkspace(null);
    setActiveTab("DASHBOARD");
  };

  if (!session || !workspace) {
    return <AuthView onAuthSuccess={handleLoginSuccess} />;
  }

  // Permissions restrictions parameters
  const isPemilik = session.role === "PEMILIK";
  const isAdmin = session.role === "ADMIN";
  const isKasir = session.role === "KASIR";

  // Hide master or reports from simple Cashier roles
  const hasInventoryAccess = isPemilik || isAdmin;
  const hasReportsAccess = isPemilik || isAdmin;
  const hasAIAccess = isPemilik || isAdmin;

  // Sidebar Menu lists
  const navigationItems = [
    { key: "DASHBOARD", label: t.nav.dashboard, icon: LayoutDashboard, visible: true },
    { key: "KASIR", label: t.nav.cashier, icon: ShoppingCart, visible: true },
    { key: "MASTER", label: t.nav.inventory, icon: Archive, visible: hasInventoryAccess },
    { key: "BARANG_MASUK", label: t.nav.stockIn, icon: PlusCircle, visible: hasInventoryAccess },
    { key: "KASBON", label: t.nav.kasbon, icon: CreditCard, visible: true },
    { key: "LAPORAN", label: t.nav.reports, icon: BarChart3, visible: hasReportsAccess },
    { key: "AI_ANALYST", label: t.nav.aiAnalyst, icon: Sparkles, visible: hasAIAccess },
    { key: "PENGATURAN", label: t.nav.settings, icon: Settings, visible: true },
  ];

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col font-sans select-none antialiased">
      
      {/* Top Header navbar */}
      <header className="no-print bg-[#1E293B] border-b border-[#334155]/60 px-5 py-3 flex items-center justify-between sticky top-0 z-40 select-none">
        <div className="flex items-center gap-3">
          {workspace.logoToko ? (
            <img
              src={workspace.logoToko}
              alt="Logo"
              className="w-10 h-10 rounded-xl object-cover shrink-0 shadow-lg shadow-blue-500/10 select-none border border-slate-700"
            />
          ) : (
            <div className="w-9 h-9 bg-gradient-to-tr from-[#3B82F6] to-[#60A5FA] rounded-xl flex items-center justify-center font-display font-black text-white shrink-0 shadow-lg shadow-blue-500/10">
              {workspace.namaToko ? workspace.namaToko.charAt(0).toUpperCase() : "K"}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-display font-bold uppercase tracking-tight text-white leading-none">
                {workspace.namaToko}
              </h1>
              <span className={`text-[8.5px] px-2 py-0.5 rounded font-black tracking-widest ${
                isPemilik 
                  ? "bg-emerald-500/15 text-[#22C55E]" 
                  : isAdmin 
                  ? "bg-blue-500/15 text-blue-400" 
                  : "bg-amber-500/15 text-amber-500"
              }`}>
                {session.role === "PEMILIK" ? t.common.owner : session.role === "ADMIN" ? t.common.admin : t.common.cashier}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5">Slogan: {t.nav.slogan}</p>
          </div>
        </div>

        {/* Operating Operator info */}
        <div className="flex items-center gap-4">
          {/* Language Switcher */}
          <div className="flex bg-slate-800/80 p-0.5 rounded-lg border border-slate-750/50">
            <button
              onClick={() => setLanguage("id")}
              className={`px-2 py-1 text-[10px] font-bold rounded-md transition cursor-pointer ${
                language === "id"
                  ? "bg-[#3B82F6] text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ID
            </button>
            <button
              onClick={() => setLanguage("en")}
              className={`px-2 py-1 text-[10px] font-bold rounded-md transition cursor-pointer ${
                language === "en"
                  ? "bg-[#3B82F6] text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              EN
            </button>
          </div>

          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs text-slate-200 font-medium">{session.nama}</span>
            <span className="text-[9px] text-slate-505 font-mono">{session.email}</span>
          </div>

          <div className="w-px h-8 bg-slate-800"></div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 text-xs font-bold rounded-lg transition cursor-pointer"
            title="Keluar Akun"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Container Layout */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        
        {/* Dynamic Navigation Sidebar Column */}
        <aside className="no-print bg-[#1E293B]/40 border-r border-[#334155]/30 w-16 md:w-56 shrink-0 p-3 hidden sm:flex flex-col justify-between select-none">
          <div className="space-y-1">
            <p className="hidden md:block text-[9px] font-bold uppercase text-slate-500 tracking-widest px-3 mb-2 pt-2">{t.nav.menuHeader}</p>
            {navigationItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                const isSelected = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => setActiveTab(item.key as ViewTab)}
                    className={`w-full py-2.5 px-3 rounded-xl text-left font-medium transition duration-150 flex items-center gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-[#3B82F6] text-white font-bold shadow-md shadow-blue-500/10"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-850"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="hidden md:inline text-xs">{item.label}</span>
                  </button>
                );
              })}
          </div>

          {/* Slogan footnote badge */}
          <div className="hidden md:block p-3 bg-[#111827]/40 rounded-xl border border-[#334155]/20 text-[10px] text-slate-505 leading-relaxed">
            <p className="font-semibold text-slate-400">{t.nav.warungCerdas}</p>
            <p className="mt-0.5 text-slate-500">{t.nav.secureLocal}</p>
          </div>
        </aside>

        {/* Dynamic Bottom Navbar for Mobile */}
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-45 bg-[#1E293B] border-t border-[#334155]/60 flex justify-around py-2 px-1 no-print">
          {navigationItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key as ViewTab)}
                  className={`flex flex-col items-center justify-center p-1.5 rounded-lg transition relative ${
                    isSelected ? "text-[#3B82F6]" : "text-slate-405 hover:text-slate-300"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[8px] mt-1 tracking-tight font-medium">{item.label.split(" ")[0]}</span>
                </button>
              );
            })}
        </nav>

        {/* Primary Tab Route Panel viewport */}
        <main className="flex-1 p-4 md:p-6 pb-24 sm:pb-6 overflow-hidden">
          {activeTab === "DASHBOARD" && (
            <DashboardView workspace={workspace} session={session} onNavigate={(tab) => setActiveTab(tab as any)} />
          )}

          {activeTab === "KASIR" && (
            <CashierView
              workspace={workspace}
              session={session}
              onUpdateWorkspace={handleUpdateWorkspace}
            />
          )}

          {activeTab === "MASTER" && hasInventoryAccess && (
            <InventoryView
              workspace={workspace}
              session={session}
              onUpdateWorkspace={handleUpdateWorkspace}
            />
          )}

          {activeTab === "BARANG_MASUK" && hasInventoryAccess && (
            <StockInView
              workspace={workspace}
              session={session}
              onUpdateWorkspace={handleUpdateWorkspace}
            />
          )}

          {activeTab === "KASBON" && (
            <KasbonView
              workspace={workspace}
              session={session}
              onUpdateWorkspace={handleUpdateWorkspace}
            />
          )}

          {activeTab === "LAPORAN" && hasReportsAccess && (
            <ReportsView workspace={workspace} session={session} />
          )}

          {activeTab === "AI_ANALYST" && hasAIAccess && (
            <AIAnalysisView workspace={workspace} session={session} />
          )}

          {activeTab === "PENGATURAN" && (
            <ProfileView
              workspace={workspace}
              session={session}
              onUpdateWorkspace={handleUpdateWorkspace}
              onLogout={handleLogout}
            />
          )}
        </main>

      </div>
    </div>
  );
}
