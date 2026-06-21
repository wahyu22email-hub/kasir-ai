import React, { useState } from "react";
import { WorkspaceData, Barang, AuthSession } from "../types";
import { Plus, Search, Edit3, Trash2, Package, Tag, Coins, RefreshCw, Layers } from "lucide-react";
import { motion } from "motion/react";
import { logActivityToWorkspace } from "../db";
import { useLanguage } from "../contexts/LanguageContext";

interface InventoryViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onUpdateWorkspace: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export default function InventoryView({ workspace, session, onUpdateWorkspace }: InventoryViewProps) {
  const { language, t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Barang | null>(null);

  // Form states
  const [nama, setNama] = useState("");
  const [kategori, setKategori] = useState("Sembako");
  const [hargaModal, setHargaModal] = useState(0);
  const [hargaJual, setHargaJual] = useState(0);
  const [stok, setStok] = useState(0);
  const [barcode, setBarcode] = useState("");

  const [errorLocal, setErrorLocal] = useState("");

  // Role permissions
  const hasEditPermission = session.role === "PEMILIK" || session.role === "ADMIN";

  // Categories extracted from current items
  const categoriesList = ["Semua", ...Array.from(new Set(workspace.items.map((i) => i.kategori || "Lainnya")))];

  // Filter items
  const filteredItems = workspace.items.filter((item) => {
    const matchesSearch =
      item.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.barcode && item.barcode.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === "Semua" || item.kategori === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const generateRandomID = () => {
    const num = Math.floor(Math.random() * 900000) + 100000;
    return `BRG-${num}`;
  };

  const openAddModal = () => {
    setEditingItem(null);
    setNama("");
    setKategori("Sembako");
    setHargaModal(0);
    setHargaJual(0);
    setStok(0);
    setBarcode("");
    setErrorLocal("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: Barang) => {
    setEditingItem(item);
    setNama(item.nama);
    setKategori(item.kategori);
    setHargaModal(item.hargaModal);
    setHargaJual(item.hargaJual);
    setStok(item.stok);
    setBarcode(item.barcode || "");
    setErrorLocal("");
    setIsModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLocal("");

    if (!nama.trim() || !kategori.trim()) {
      setErrorLocal(language === "id" ? "Nama barang wajib diisi!" : "Product name is required!");
      return;
    }

    if (hargaJual < hargaModal) {
      setErrorLocal(t.inventory.invalidPriceError);
      return;
    }

    const timestamp = new Date().toISOString();

    if (editingItem) {
      // PROSES EDIT BARANG
      onUpdateWorkspace((prev) => {
        // Check duplicate barcode if changed
        if (barcode.trim() && barcode.trim() !== editingItem.barcode) {
          const dup = prev.items.some((it) => it.id !== editingItem.id && it.barcode === barcode.trim());
          if (dup) {
            setErrorLocal(language === "id" ? "Kode barcode sudah digunakan oleh barang lain!" : "Barcode already registered!");
            return prev;
          }
        }

        const nextItems = prev.items.map((it) => {
          if (it.id === editingItem.id) {
            return {
              ...it,
              nama: nama.trim(),
              kategori: kategori.trim(),
              hargaModal,
              hargaJual,
              stok,
              barcode: barcode.trim() || undefined,
              tanggalDiubah: timestamp,
            };
          }
          return it;
        });

        setTimeout(() => {
          logActivityToWorkspace(prev.emailOwner, session.nama, `Mengubah data barang '${nama.trim()}' (ID: ${editingItem.id})`);
        }, 50);

        return { ...prev, items: nextItems };
      });
    } else {
      // TAMBAH BARANG BARU
      const newId = generateRandomID();
      if (barcode.trim() && workspace.items.some((it) => it.barcode === barcode.trim())) {
        setErrorLocal(language === "id" ? "Kode barcode sudah digunakan oleh barang lain!" : "Barcode already registered!");
        return;
      }

      const newItem: Barang = {
        id: newId,
        nama: nama.trim(),
        kategori: kategori.trim(),
        hargaModal,
        hargaJual,
        stok,
        barcode: barcode.trim() || undefined,
        tanggalDibuat: timestamp,
        tanggalDiubah: timestamp,
      };

      onUpdateWorkspace((prev) => {
        const nextItems = [...prev.items, newItem];

        setTimeout(() => {
          logActivityToWorkspace(prev.emailOwner, session.nama, `Menambahkan barang baru '${nama.trim()}' (ID: ${newId})`);
        }, 50);

        return { ...prev, items: nextItems };
      });
    }

    setIsModalOpen(false);
  };

  const handleDelete = (itemId: string, itemNama: string) => {
    const confMsg = language === "id" 
      ? `Apakah Anda yakin ingin menghapus barang '${itemNama}' dari Master?` 
      : `Are you sure you want to remove product '${itemNama}' from Master catalogue?`;

    if (!window.confirm(confMsg)) {
      return;
    }

    onUpdateWorkspace((prev) => {
      const nextItems = prev.items.filter((it) => it.id !== itemId);
      setTimeout(() => {
        logActivityToWorkspace(prev.emailOwner, session.nama, `Menghapus barang '${itemNama}' (ID: ${itemId})`);
      }, 50);

      return { ...prev, items: nextItems };
    });
  };

  const fillRandomBarcode = () => {
    const num = Math.floor(Math.random() * 899999999999) + 100000000000;
    setBarcode(num.toString());
  };

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,ID,Nama,Kategori,Harga Modal,Harga Jual,Stok,Barcode\n";
    workspace.items.forEach((item) => {
      const row = [
        item.id,
        `"${item.nama.replace(/"/g, '""')}"`,
        item.kategori,
        item.hargaModal,
        item.hargaJual,
        item.stok,
        item.barcode || ""
      ].join(",");
      csvContent += row + "\n";
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Katalog_${workspace.namaToko.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-white">{t.inventory.title}</h2>
          <p className="text-slate-400 text-xs mt-0.5">{t.inventory.subTitle}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportToCSV}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-[#334155] text-slate-300 font-medium rounded-xl text-xs flex items-center gap-2 transition cursor-pointer"
          >
            <span>{t.inventory.exportCsv}</span>
          </button>
          {hasEditPermission && (
            <button
              onClick={openAddModal}
              className="px-4 py-2.5 bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium rounded-xl text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>{t.inventory.addProduct}</span>
            </button>
          )}
        </div>
      </div>

      {/* Searching filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-[#1E293B] p-4 rounded-xl border border-[#334155]/40 text-sm">
        {/* Search Input */}
        <div className="md:col-span-2 relative">
          <Search className="absolute left-3 top-3 w-4.5 h-4.5 text-slate-400" />
          <input
            type="text"
            className="w-full pl-10 pr-4 py-2.5 bg-[#0F172A] border border-[#334155] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] text-xs transition"
            placeholder={t.inventory.searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Category Pill select combo */}
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            className="w-full py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6] text-xs px-2"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {categoriesList.map((cat, idx) => (
              <option key={idx} value={cat}>
                {cat === "Semua" ? t.inventory.allCategory : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="text-right text-slate-400 flex items-center justify-end font-mono text-xs pr-2">
          {filteredItems.length} {language === "id" ? "dari" : "of"} {workspace.items.length} {language === "id" ? "barang" : "items"}
        </div>
      </div>

      {/* Grid Catalog Cards */}
      {filteredItems.length === 0 ? (
        <div className="text-center py-20 bg-[#1E293B]/40 rounded-xl border border-[#334155]/20">
          <Package className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-300 font-medium text-sm">{language === "id" ? "Barang Tidak Ditemukan" : "No products found"}</p>
          <p className="text-slate-500 text-xs mt-1">
            {language === "id" ? "Coba sesuaikan pencarian atau tambahkan barang baru terlebih dahulu." : "Adjust filters or try adding a new item."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => {
            const isCritical = item.stok <= 5;
            return (
              <div
                key={item.id}
                className="bg-[#1E293B] rounded-2xl border border-[#334155]/50 overflow-hidden flex flex-col justify-between group p-5 hover:border-slate-500 transition relative"
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">
                      {item.id}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-semibold text-[9px] uppercase">
                      {item.kategori}
                    </span>
                  </div>

                  <h3 className="text-white font-medium text-sm leading-snug line-clamp-2 min-h-[40px]">
                    {item.nama}
                  </h3>

                  {item.barcode && (
                    <p className="text-[9.5px] font-mono text-slate-500 mt-1">
                      Barcode: {item.barcode}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#334155]/30 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-[#3B82F6]" />
                      {language === "id" ? "Modal" : "Cost HPP"}
                    </span>
                    <span className="font-mono font-semibold text-slate-205">
                      Rp {item.hargaModal.toLocaleString("id-ID")}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-emerald-450" />
                      {language === "id" ? "Retail Jual" : "Retail Sell"}
                    </span>
                    <span className="font-mono font-bold text-emerald-450 text-sm">
                      Rp {item.hargaJual.toLocaleString("id-ID")}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs pt-1">
                    <span className="text-slate-400 font-medium">{t.inventory.stock}</span>
                    <span className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${isCritical ? "bg-rose-950/40 text-rose-300" : "bg-slate-800 text-white"}`}>
                      {item.stok} unit
                    </span>
                  </div>
                </div>

                {hasEditPermission && (
                  <div className="mt-4 pt-3 border-t border-[#334155]/20 flex gap-2 justify-end">
                    <button
                      onClick={() => openEditModal(item)}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-305 rounded-lg transition cursor-pointer"
                      title={t.common.edit}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id, item.nama)}
                      className="p-2 bg-rose-950/20 hover:bg-rose-900 border border-rose-900/10 text-rose-300 rounded-lg transition cursor-pointer"
                      title={t.common.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* POPUP MODAL DIALOG */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-[#1E293B] border border-[#334155]/60 rounded-2xl p-6 shadow-2xl relative"
          >
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-405 hover:text-white"
            >
              <XIcon className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-display font-semibold text-white mb-4">
              {editingItem ? t.inventory.editProduct : t.inventory.addProduct}
            </h3>

            {errorLocal && (
              <div className="mb-4 p-3 bg-rose-950/40 border border-rose-500/50 text-rose-200 text-xs rounded-lg">
                {errorLocal}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-404 block mb-1">
                  {t.inventory.productName} *
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white"
                  placeholder={language === "id" ? "Contoh: Beras Pandan Wangi 5kg" : "Example: Jasmine Rice 5kg"}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">{t.inventory.category} *</label>
                  <select
                    className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                  >
                    <option value="Sembako">{language === "id" ? "Sembako" : "Groceries"}</option>
                    <option value="Makanan">{language === "id" ? "Makanan" : "Foods"}</option>
                    <option value="Minuman">{language === "id" ? "Minuman" : "Drinks"}</option>
                    <option value="Rokok">{language === "id" ? "Rokok" : "Tobacco"}</option>
                    <option value="Kebutuhan Rumah">{language === "id" ? "Kebutuhan Rumah" : "Household"}</option>
                    <option value="Obat-obatan">{language === "id" ? "Obat-obatan" : "Pharma"}</option>
                    <option value="Lainnya">{language === "id" ? "Lainnya" : "Others"}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                    {editingItem ? (language === "id" ? "Update Stok *" : "Stock count *") : t.inventory.stock} *
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white text-right font-mono"
                    value={stok}
                    onChange={(e) => setStok(Math.max(0, parseInt(e.target.value) || 0))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">{t.inventory.costPrice} *</label>
                  <input
                    type="number"
                    min="0"
                    className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white text-right font-mono"
                    value={hargaModal}
                    onChange={(e) => setHargaModal(Math.max(0, parseInt(e.target.value) || 0))}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">{t.inventory.sellPrice} *</label>
                  <input
                    type="number"
                    min="0"
                    className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white text-right font-mono"
                    value={hargaJual}
                    onChange={(e) => setHargaJual(Math.max(0, parseInt(e.target.value) || 0))}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t.inventory.barcodeLabel}</label>
                  <button
                    type="button"
                    onClick={fillRandomBarcode}
                    className="text-[10.5px] text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    {language === "id" ? "Acak Kode" : "Generate Barcode"}
                  </button>
                </div>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-white font-mono placeholder-slate-600 focus:outline-none"
                  placeholder={t.inventory.barcodePlaceholder}
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                />
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-[#334155]/40 mt-4 text-xs">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg font-semibold transition cursor-pointer"
                >
                  {t.inventory.saveProduct}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
