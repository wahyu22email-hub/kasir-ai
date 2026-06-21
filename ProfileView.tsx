import React, { useState } from "react";
import { WorkspaceData, AuthSession, SubUser } from "../types";
import { User, Store, ShieldAlert, Key, Plus, Trash2, Shield, Download, Upload, ClipboardList, Phone, FileText, CheckCircle, RefreshCw } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { motion } from "motion/react";
import { useLanguage } from "../contexts/LanguageContext";

interface ProfileViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onUpdateWorkspace: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
  onLogout: () => void;
}

type SettingsSubTab = "PROFIL" | "AKSES" | "BACKUP" | "LOGS";

export default function ProfileView({ workspace, session, onUpdateWorkspace, onLogout }: ProfileViewProps) {
  const { language, t } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<SettingsSubTab>("PROFIL");

  // Profile Form States
  const [namaToko, setNamaToko] = useState(workspace.namaToko);
  const [namaPemilik, setNamaPemilik] = useState(workspace.namaPemilik);
  const [nomorWhatsApp, setNomorWhatsApp] = useState(workspace.nomorWhatsApp || "");
  const [catatanStruk, setCatatanStruk] = useState(workspace.catatanStruk || "");
  const [logoToko, setLogoToko] = useState(workspace.logoToko || "");

  const [profileSuccess, setProfileSuccess] = useState("");

  // SubUser creation States (PEMILIK only)
  const [subNama, setSubNama] = useState("");
  const [subEmail, setSubEmail] = useState("");
  const [subPassword, setSubPassword] = useState("");
  const [subRole, setSubRole] = useState<"ADMIN" | "KASIR">("KASIR");
  const [subError, setSubError] = useState("");
  const [subSuccess, setSubSuccess] = useState("");

  // Backup files states
  const [backupSuccessMsg, setBackupSuccessMsg] = useState("");
  const [restoreErrorMsg, setRestoreErrorMsg] = useState("");

  const isPemilik = session.role === "PEMILIK";

  // Action: Save Profile configurations
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess("");

    onUpdateWorkspace((prev) => {
      const updated = {
        ...prev,
        namaToko: namaToko.trim(),
        namaPemilik: namaPemilik.trim(),
        nomorWhatsApp: nomorWhatsApp.trim(),
        catatanStruk: catatanStruk.trim(),
        logoToko: logoToko.trim() || undefined,
      };

      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Mengubah data profil toko dan struk.`);
      }, 50);

      return updated;
    });

    setProfileSuccess(t.settings.settingsUpdated);
    setTimeout(() => setProfileSuccess(""), 3000);
  };

  // Action: Image file logo uploader converter base64
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 500) {
        alert(language === "id" ? "Gambar logo terlalu besar! Batas maksimal adalah 500KB." : "Logo image too large! Max boundary is 500KB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoToko(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Action: Add employee sub-user
  const handleAddSubUser = (e: React.FormEvent) => {
    e.preventDefault();
    setSubError("");
    setSubSuccess("");

    if (!subNama.trim() || !subEmail.trim() || !subPassword.trim()) {
      setSubError(language === "id" ? "Semua kolom nama, email, dan password wajib diisi!" : "Name, email, and password fields are required!");
      return;
    }

    if (subPassword.length < 6) {
      setSubError(language === "id" ? "Password wajib minimal 6 karakter!" : "Password must be at least 6 characters!");
      return;
    }

    // Email duplication verify in current workspace
    const emailLower = subEmail.trim().toLowerCase();
    const isDupe = (workspace.subUsers || []).some((su) => su.email.toLowerCase() === emailLower);
    if (isDupe || emailLower === workspace.emailOwner.toLowerCase()) {
      setSubError(language === "id" ? "Email ini sudah digunakan!" : "This email address is already in use!");
      return;
    }

    const newSub: SubUser = {
      id: `USR-${Math.floor(1000 + Math.random() * 9000)}`,
      nama: subNama.trim(),
      email: emailLower,
      password: subPassword,
      role: subRole,
    };

    onUpdateWorkspace((prev) => {
      const prevSubs = prev.subUsers || [];
      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Membuat akun staf baru: '${newSub.nama}' (${newSub.role})`);
      }, 50);

      return {
        ...prev,
        subUsers: [...prevSubs, newSub],
      };
    });

    setSubSuccess(t.settings.employeeAdded);
    setSubNama("");
    setSubEmail("");
    setSubPassword("");
  };

  // Action: Remove employee sub-user
  const handleRemoveSubUser = (subId: string, subName: string) => {
    if (!window.confirm(t.settings.confirmDeleteEmployee)) {
      return;
    }

    onUpdateWorkspace((prev) => {
      const nextSubs = (prev.subUsers || []).filter((su) => su.id !== subId);
      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Menghapus hak akses staf: '${subName}'`);
      }, 50);

      return {
        ...prev,
        subUsers: nextSubs,
      };
    });
  };

  // Action: Downloading entire JSON workspace structure
  const handleDownloadBackup = () => {
    const backupDataStr = JSON.stringify(workspace, null, 2);
    const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(backupDataStr);

    const link = document.createElement("a");
    link.setAttribute("href", dataUri);
    link.setAttribute("download", `KASIR_AI_BACKUP_${workspace.namaToko.replace(/\s+/g, "_")}_${new Date().toISOString().substring(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setBackupSuccessMsg(language === "id" ? "File backup JSON berhasil dicadangkan dan diunduh ke perangkat Anda!" : "JSON Backup database downloaded successfully to your device!");
    logActivityToWorkspace(workspace.emailOwner, session.nama, "Melakukan pencadangan database toko secara manual");
    setTimeout(() => setBackupSuccessMsg(""), 4000);
  };

  // Action: Restore JSON backup uploader files
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        
        // Validation check to see if it resembles a real WorkspaceData structure
        if (!parsed.emailOwner || !parsed.namaToko || !parsed.items || !parsed.transactions) {
          throw new Error(language === "id" ? "Struktur file backup tidak valid atau rusak!" : "Invalid checkout file backup schema.");
        }

        const restoreConfirm = language === "id"
          ? `PERINGATAN: Mengembalikan cadangan akan menimpa seluruh data toko '${workspace.namaToko}' saat ini secara permanen. Apakah Anda yakin ingin melanjutkan?`
          : `WARNING: Restoring backup overrides current store data for '${workspace.namaToko}' permanently. Continue?`;

        if (!window.confirm(restoreConfirm)) {
          return;
        }

        onUpdateWorkspace(() => parsed);
        alert(language === "id" ? "Restorasi sukses! Data toko Anda telah dipulihkan." : "Restoration successful! Your dataset has been recovered.");
        logActivityToWorkspace(parsed.emailOwner, session.nama, "Melakukan pemulihan (restore) database toko dari file JSON");
        window.location.reload();
      } catch (err: any) {
        setRestoreErrorMsg(err.message || "Gagal mengurai file JSON!");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-display font-semibold text-white">{t.settings.title}</h2>
        <p className="text-slate-400 text-xs mt-0.5 font-sans">{t.settings.subTitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Navigation settings tab */}
        <div className="md:col-span-3 flex flex-col gap-1 bg-[#1E293B]/40 p-2 rounded-xl border border-[#334155]/20 text-xs text-slate-300 h-fit no-print">
          <button
            onClick={() => setActiveSubTab("PROFIL")}
            className={`w-full py-2.5 px-3 rounded-lg text-left font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "PROFIL" ? "bg-[#3B82F6] text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <Store className="w-4 h-4" />
            <span>{language === "id" ? "Profil Toko" : "Store Profile"}</span>
          </button>
          
          <button
            onClick={() => setActiveSubTab("AKSES")}
            className={`w-full py-2.5 px-3 rounded-lg text-left font-bold transition flex items-center justify-between cursor-pointer ${
              activeSubTab === "AKSES" ? "bg-[#3B82F6] text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span>{t.settings.employeeTab}</span>
            </div>
            {!isPemilik && <span className="text-[9px] bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Owner only</span>}
          </button>

          <button
            onClick={() => setActiveSubTab("BACKUP")}
            className={`w-full py-2.5 px-3 rounded-lg text-left font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "BACKUP" ? "bg-[#3B82F6] text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Backup / {language === "id" ? "Restorasi" : "Restore"}</span>
          </button>

          <button
            onClick={() => setActiveSubTab("LOGS")}
            className={`w-full py-2.5 px-3 rounded-lg text-left font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "LOGS" ? "bg-[#3B82F6] text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Audit Logs</span>
          </button>
        </div>

        {/* Content displays */}
        <div className="md:col-span-9 bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm">
          {activeSubTab === "PROFIL" && (
            /* SECTION: FILE CUSTOM PROFIL TOKO */
            <div className="space-y-4">
              <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350 border-b border-[#334155]/30 pb-2">{t.settings.shopProfile}</h3>
              
              {profileSuccess && (
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-lg text-emerald-250 text-xs">
                  {profileSuccess}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Shop name */}
                  <div>
                    <label className="text-xs uppercase font-semibold text-slate-400 block mb-1">{t.settings.shopName} *</label>
                    <div className="relative">
                      <Store className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-500" />
                      <input
                        type="text"
                        className="w-full pl-10 pr-3 py-2 bg-[#0F172A] border border-[#334155] rounded-xl text-white focus:outline-none text-xs"
                        value={namaToko}
                        onChange={(e) => setNamaToko(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {/* Owner name */}
                  <div>
                    <label className="text-xs uppercase font-semibold text-slate-400 block mb-1">{language === "id" ? "Nama Pemilik *" : "Owner Name *"}</label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-500" />
                      <input
                        type="text"
                        className="w-full pl-10 pr-3 py-2 bg-[#0F172A] border border-[#334155] rounded-xl text-white focus:outline-none text-xs"
                        value={namaPemilik}
                        onChange={(e) => setNamaPemilik(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* WA digits */}
                  <div>
                    <label className="text-xs uppercase font-semibold text-slate-400 block mb-1">{language === "id" ? "Nomor WhatsApp Toko" : "Store WhatsApp (IDR receipt)"}</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-505" />
                      <input
                        type="text"
                        className="w-full pl-10 pr-3 py-2 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-650 focus:outline-none text-xs"
                        placeholder="Contoh: 628123456789"
                        value={nomorWhatsApp}
                        onChange={(e) => setNomorWhatsApp(e.target.value)}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 block">{t.settings.whatsappHint}</span>
                  </div>

                  {/* Logo uploaders */}
                  <div>
                    <label className="text-xs uppercase font-semibold text-slate-400 block mb-2">{t.settings.logoLabel}</label>
                    <div className="flex items-center gap-3">
                      {logoToko ? (
                        <img
                          src={logoToko}
                          alt="Logo"
                          className="w-10 h-10 rounded-full object-cover border border-slate-500"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#0F172A]/40 flex items-center justify-center border border-[#334155] font-semibold text-[#3B82F6]">
                          -
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        id="logo-upload-input"
                        onChange={handleLogoUpload}
                        className="text-xs text-slate-400 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-slate-800 file:text-slate-205 file:hover:bg-slate-700 file:cursor-pointer"
                      />
                    </div>
                    <span className="text-[10px] text-slate-505 block mt-1">{t.settings.logoHint}</span>
                  </div>
                </div>

                {/* Receipt note */}
                <div>
                  <label className="text-xs uppercase font-semibold text-slate-400 block mb-1">{t.settings.receiptNote}</label>
                  <div className="relative">
                    <FileText className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-500" />
                    <input
                      type="text"
                      className="w-full pl-10 pr-3 py-2 bg-[#0F172A] border border-[#334155] rounded-xl text-white focus:outline-none text-xs"
                      value={catatanStruk}
                      onChange={(e) => setCatatanStruk(e.target.value)}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">{t.settings.receiptNoteHint}</span>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs tracking-wider uppercase transition cursor-pointer"
                  >
                    {t.settings.saveSettingsBtn}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeSubTab === "AKSES" && (
            /* SECTION: HAK AKSES DAN SUB-USERS */
            <div className="space-y-6">
              <div className="border-b border-[#334155]/30 pb-2 flex justify-between items-center">
                <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350">{t.settings.employeeTab}</h3>
                <span className="text-[10.5px] bg-[#3B82F6]/10 text-[#3B82F6] px-2 py-0.5 rounded font-bold uppercase">Multitenant</span>
              </div>

              {!isPemilik ? (
                <div className="p-4 bg-amber-950/20 border border-amber-500/20 rounded-xl text-xs text-slate-350 leading-relaxed">
                  <p className="font-semibold text-amber-400 mb-1">{t.common.unauthorized}</p>
                  {language === "id" 
                    ? "Hanya akun pembuat toko utama yang memiliki hak PEMILIK yang bisa membuat sub-user untuk staf kasir atau admin toko lainnya."
                    : "Only the main workspace root OWNER has permissions to orchestrate permissions and register sub-level accounts."}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Input create form */}
                  <div className="lg:col-span-5 bg-[#0F172A]/50 p-4 rounded-xl border border-[#334155]/20 h-fit">
                    <h4 className="text-xs font-bold uppercase text-slate-300 mb-3 block">{language === "id" ? "Buat Staf Baru" : "Register Employee"}</h4>
                    
                    {subError && <p className="text-xs text-rose-450 bg-rose-950/20 border border-rose-500/10 p-2 rounded mb-3">{subError}</p>}
                    {subSuccess && <p className="text-xs text-emerald-450 bg-emerald-950/20 border border-emerald-500/10 p-2 rounded mb-3">{subSuccess}</p>}

                    <form onSubmit={handleAddSubUser} className="space-y-3 text-xs w-full">
                      <div>
                        <label className="text-[10.5px] uppercase font-semibold text-slate-400 block mb-1">{t.settings.employeeName}</label>
                        <input
                          type="text"
                          className="w-full bg-[#0F172A] border border-[#334155] rounded px-2.5 py-1.5 text-white focus:outline-none"
                          placeholder="Budi Setiawan"
                          value={subNama}
                          onChange={(e) => setSubNama(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] uppercase font-semibold text-slate-400 block mb-1">{t.settings.employeeEmail}</label>
                        <input
                          type="email"
                          className="w-full bg-[#0F172A] border border-[#334155] rounded px-2.5 py-1.5 text-white focus:outline-none"
                          placeholder="budi@toko.com"
                          value={subEmail}
                          onChange={(e) => setSubEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] uppercase font-semibold text-slate-400 block mb-1">{t.settings.employeePassword}</label>
                        <input
                          type="password"
                          className="w-full bg-[#0F172A] border border-[#334155] rounded px-2.5 py-1.5 text-white focus:outline-none"
                          placeholder="Min. 6 karakter"
                          value={subPassword}
                          onChange={(e) => setSubPassword(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] uppercase font-semibold text-slate-400 block mb-1">{t.settings.employeeRole}</label>
                        <select
                          className="w-full bg-[#0F172A] border border-[#334155] rounded px-2 py-1.5 text-white cursor-pointer"
                          value={subRole}
                          onChange={(e) => setSubRole(e.target.value as any)}
                        >
                          <option value="KASIR">KASIR - {language === "id" ? "Hanya Kasir & Kasbon" : "Sales & Credits only"}</option>
                          <option value="ADMIN">ADMIN - {language === "id" ? "Master Barang & Laporan" : "Master Catalogue & Reports"}</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded font-bold transition flex items-center justify-center gap-1.5 cursor-pointer mt-4"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t.settings.saveEmployee}</span>
                      </button>
                    </form>
                  </div>

                  {/* Right: Lists of sub-users */}
                  <div className="lg:col-span-7 space-y-4">
                    <h4 className="text-xs font-bold uppercase text-slate-400 block mb-1">{language === "id" ? "Staf Terdaftar" : "Active Staff Members"}</h4>
                    {(workspace.subUsers || []).length === 0 ? (
                      <p className="text-slate-500 text-xs italic py-6">{language === "id" ? "Belum ada akun sub-user tambahan." : "No supplementary employees registered yet."}</p>
                    ) : (
                      <div className="space-y-2">
                        {(workspace.subUsers || []).map((su) => (
                          <div key={su.id} className="p-3 bg-[#0F172A]/40 rounded-xl border border-[#334155]/20 flex justify-between items-center text-xs">
                            <div>
                              <p className="font-bold text-slate-100">{su.nama}</p>
                              <p className="text-[10px] text-slate-500 font-mono italic mt-0.5">{su.email}</p>
                              <span className="inline-block mt-1.5 px-2 py-0.5 text-[8.5px] rounded bg-slate-800 text-slate-300 font-bold tracking-wider">
                                {t.settings.tableEmpRole}: {su.role}
                              </span>
                            </div>
                            <button
                              onClick={() => handleRemoveSubUser(su.id, su.nama)}
                              className="p-1.5 bg-rose-950/20 text-rose-400 hover:bg-rose-500/20 rounded transition cursor-pointer"
                              title="Cabut Akses"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSubTab === "BACKUP" && (
            /* SECTION: BACKUP AND RESTORE JSON DATABASE GRAPHICS */
            <div className="space-y-6">
              <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350 border-b border-[#334155]/30 pb-2">{language === "id" ? "Pencadangan (Backup) & Restorasi" : "Durable JSON backups"}</h3>

              {backupSuccessMsg && <p className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-lg text-emerald-250 text-xs">{backupSuccessMsg}</p>}
              {restoreErrorMsg && <p className="p-3 bg-red-950/40 border border-red-500/50 rounded-lg text-red-250 text-xs">{restoreErrorMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Backup Manual box */}
                <div className="p-5 bg-[#0F172A]/40 rounded-xl border border-[#334155]/20 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Download className="w-5 h-5 text-[#3B82F6]" />
                      <span>{language === "id" ? "Backup / Cadangkan Manual" : "Export Manual JSON"}</span>
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed mt-2 font-sans">
                      {language === "id"
                        ? "Unduh seluruh data warung Anda (profil, items katalog, kasbon, transaksi, dan aktivitas logs) menjadi satu file aman berformat JSON langsung ke hardisk perangkat Anda."
                        : "Download entire dataset (store credentials, stock masters, debt logs, transactions history and logs) into a single standalone offline .JSON file."}
                    </p>
                  </div>
                  <button
                    onClick={handleDownloadBackup}
                    className="mt-4 py-2 px-4 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-bold rounded-lg text-xs tracking-wider uppercase transition cursor-pointer text-center"
                  >
                    {language === "id" ? "Ambil Cadangan (.JSON)" : "Download Backup"}
                  </button>
                </div>

                {/* Restore manual box */}
                <div className="p-5 bg-[#0F172A]/40 rounded-xl border border-[#334155]/20 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Upload className="w-5 h-5 text-amber-500" />
                      <span>{language === "id" ? "Restore / Pulihkan Cadangan" : "Import / Recovery JSON"}</span>
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed mt-2 font-sans">
                      {language === "id"
                        ? "Unggah kembali file backup JSON yang sebelumnya diunduh untuk memulihkan seluruh katalog dagangan, riwayat kasbon, dan nominal sisa hutang secara instan."
                        : "Upload a previously harvested JSON file to dynamically restore and override your catalogues, settings registers and debt residues instantly."}
                    </p>
                  </div>
                  <div className="mt-4 relative">
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleRestoreBackup}
                      id="uploader-restore-input"
                      className="hidden"
                    />
                    <label
                      htmlFor="uploader-restore-input"
                      className="block py-2 px-4 bg-amber-500 hover:bg-[#D97706] text-white font-bold rounded-lg text-xs tracking-wider uppercase transition cursor-pointer text-center"
                    >
                      {language === "id" ? "Unggah File Backup (.JSON)" : "Upload Restore"}
                    </label>
                  </div>
                </div>
              </div>

              {/* Automatic backup notifications */}
              <div className="p-4 bg-blue-955/20 border border-blue-500/20 rounded-xl text-xs text-slate-350 leading-relaxed font-sans">
                <p className="font-semibold text-blue-400 mb-1">{language === "id" ? "Cadangan Otomatis Berjalan (Offline-Sync)" : "Background Autocaching Active (Offline-Secure)"}</p>
                {language === "id"
                  ? "KASIR AI mengamankan seluruh modul ke dalam cache terpisah di background secara real-time saat Anda melakukan transaksi. Data warung Anda aman dari gangguan penutupan tab peramban."
                  : "All states are safely persisted automatically inside browser storage instances on every key stroke or transaction event. Closing browser tabs is completely safe."}
              </div>
            </div>
          )}

          {activeSubTab === "LOGS" && (
            /* SECTION: AUDIT TRAIL RECAP LISTS */
            <div className="space-y-4">
              <h3 className="text-sm font-display font-semibold uppercase tracking-wider text-slate-350 border-b border-[#334155]/30 pb-2">{language === "id" ? "Audit Log Aktivitas" : "Audit Activity Logs"}</h3>
              <p className="text-xs text-slate-500 leading-relaxed font-sans">{language === "id" ? "Mencatat runutan aktivitas operasional toko lunas, restock barang, login, backup dan penghapusan data secara kronologis demi mencegah kecurangan (fraud)." : "Security trail logs recording critical operations like cashier bills, stock inputs, permissions updates, and trash removals chronologically to inhibit fraudulence."}</p>

              {(workspace.logs || []).length === 0 ? (
                <p className="text-xs text-slate-500 italic text-center py-8">{t.dashboard.noActivity}</p>
              ) : (
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                  {(workspace.logs || []).map((log) => (
                    <div key={log.id} className="p-2.5 bg-[#0F172A]/45 rounded-xl border border-[#334155]/20 flex justify-between gap-3 text-xs leading-normal">
                      <div>
                        <p className="text-slate-105 font-medium">{log.aktivitas}</p>
                        <p className="text-[10px] text-slate-505 mt-1 font-sans">
                          {language === "id" ? "Pengguna: " : "Actor: "} <strong className="text-slate-400">{log.pengguna}</strong>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-slate-400">{log.tanggal}</p>
                        <p className="text-[10px] text-slate-505 font-mono mt-0.5">{log.jam}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
