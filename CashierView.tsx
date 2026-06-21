import React, { useState, useRef, useEffect } from "react";
import { WorkspaceData, AuthSession, CartItem, Transaction, Barang, Kasbon } from "../types";
import { Search, ShoppingCart, Trash2, Plus, Minus, CreditCard, Banknote, CheckCircle, Printer, X, Share2, Scan } from "lucide-react";
import { logActivityToWorkspace } from "../db";
import { motion } from "motion/react";
import { useLanguage } from "../contexts/LanguageContext";

interface CashierViewProps {
  workspace: WorkspaceData;
  session: AuthSession;
  onUpdateWorkspace: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export default function CashierView({ workspace, session, onUpdateWorkspace }: CashierViewProps) {
  const { language, t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [barcodeScan, setBarcodeScan] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Checkout States
  const [isKasbon, setIsKasbon] = useState(false);
  const [uangDiterima, setUangDiterima] = useState(0);
  const [namaPelangganKasbon, setNamaPelangganKasbon] = useState("");

  const [checkoutError, setCheckoutError] = useState("");
  
  // Receipt Popup Modal
  const [showReceipt, setShowReceipt] = useState(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);
  const [receiptPaperSize, setReceiptPaperSize] = useState<"58" | "80" | "inkjet">("58");

  // Barcode Ref for fast keyboard scanner simulation
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // 1. Calculations
  const totalBelanja = cart.reduce((sum, item) => sum + item.barang.hargaJual * item.qty, 0);
  const kembalian = uangDiterima - totalBelanja;

  // 2. Cart Modifier Operations
  const addToCart = (barang: Barang) => {
    setCheckoutError("");
    const existing = cart.find((item) => item.barang.id === barang.id);
    if (existing) {
      if (existing.qty >= barang.stok) {
        setCheckoutError(
          language === "id"
            ? `Batas stok tercapai! Stok '${barang.nama}' hanya tersisa ${barang.stok} unit.`
            : `Stock limit reached! Stock of '${barang.nama}' only has ${barang.stok} units left.`
        );
        return;
      }
      setCart(
        cart.map((item) =>
          item.barang.id === barang.id ? { ...item, qty: item.qty + 1 } : item
        )
      );
    } else {
      if (barang.stok <= 0) {
        setCheckoutError(
          language === "id"
            ? `Barang '${barang.nama}' sedang kosong!`
            : `Product '${barang.nama}' is currently out of stock!`
        );
        return;
      }
      setCart([...cart, { barang, qty: 1 }]);
    }
  };

  const decreaseCartQty = (barangId: string) => {
    setCheckoutError("");
    const existing = cart.find((item) => item.barang.id === barangId);
    if (!existing) return;

    if (existing.qty === 1) {
      setCart(cart.filter((item) => item.barang.id !== barangId));
    } else {
      setCart(
        cart.map((item) =>
          item.barang.id === barangId ? { ...item, qty: item.qty - 1 } : item
        )
      );
    }
  };

  const removeFromCart = (barangId: string) => {
    setCheckoutError("");
    setCart(cart.filter((item) => item.barang.id !== barangId));
  };

  const clearCart = () => {
    setCheckoutError("");
    setCart([]);
  };

  // Simulate instant key simulation of physical scanner device
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError("");
    if (!barcodeScan.trim()) return;

    const matched = workspace.items.find(
      (item) => item.barcode && item.barcode.trim() === barcodeScan.trim()
    );

    if (matched) {
      addToCart(matched);
      setBarcodeScan("");
    } else {
      setCheckoutError(
        language === "id"
          ? `Barang dengan barcode '${barcodeScan}' tidak terdaftar di katalog!`
          : `Item with barcode '${barcodeScan}' is not registered in the catalog!`
      );
      setBarcodeScan("");
    }
  };

  // 3. Checkout Actions
  const handleCheckout = () => {
    setCheckoutError("");

    if (cart.length === 0) return;

    if (!isKasbon && uangDiterima < totalBelanja) {
      setCheckoutError(t.cashier.minChangeError);
      return;
    }

    if (isKasbon && !namaPelangganKasbon.trim()) {
      setCheckoutError(t.cashier.cannotPayKasbonEmptyCustomer);
      return;
    }

    const transactionId = `TX-${Math.floor(100000 + Math.random() * 900000)}`;
    const timestamp = new Date().toISOString();

    const itemsForTx = cart.map((c) => ({
      barangId: c.barang.id,
      nama: c.barang.nama,
      hargaModal: c.barang.hargaModal,
      hargaJual: c.barang.hargaJual,
      qty: c.qty,
      subtotal: c.barang.hargaJual * c.qty,
    }));

    const newTx: Transaction = {
      id: transactionId,
      items: itemsForTx,
      total: totalBelanja,
      uangDiterima: isKasbon ? 0 : uangDiterima,
      kembalian: isKasbon ? 0 : kembalian,
      tanggal: timestamp,
      jenis: isKasbon ? "KASBON" : "LUNAS",
      namaPelanggan: isKasbon ? namaPelangganKasbon.trim() : undefined,
      operator: session.nama,
    };

    onUpdateWorkspace((prev) => {
      // 1. Subtract quantities from master goods
      const updatedItems = prev.items.map((mItem) => {
        const cartMatch = cart.find((c) => c.barang.id === mItem.id);
        if (cartMatch) {
          return {
            ...mItem,
            stok: Math.max(0, mItem.stok - cartMatch.qty),
            tanggalDiubah: timestamp,
          };
        }
        return mItem;
      });

      // 2. If Kasbon on credit, append a Kasbon debt module entry
      let updatedKasbons = [...prev.kasbons];
      if (isKasbon) {
        const kasbonId = `KB-${Math.floor(100000 + Math.random() * 900000)}`;
        const newKasbon: Kasbon = {
          id: kasbonId,
          namaPelanggan: namaPelangganKasbon.trim(),
          tanggalKasbon: timestamp,
          totalHutang: totalBelanja,
          totalDibayar: 0,
          sisaHutang: totalBelanja,
          status: "BELUM BAYAR",
          riwayatCicilan: [],
        };
        updatedKasbons = [newKasbon, ...updatedKasbons];
      }

      // Add audit log
      setTimeout(() => {
        const detailAktivitas = isKasbon 
          ? `Transaksi Kasbon ${transactionId} oleh ${namaPelangganKasbon.trim()} senilai Rp ${totalBelanja.toLocaleString("id-ID")}`
          : `Penjualan Lunas ${transactionId} senilai Rp ${totalBelanja.toLocaleString("id-ID")}`;
        logActivityToWorkspace(prev.emailOwner, session.nama, detailAktivitas);
      }, 50);

      return {
        ...prev,
        items: updatedItems,
        transactions: [newTx, ...prev.transactions],
        kasbons: updatedKasbons,
      };
    });

    // Save for receipt viewing
    setCompletedTx(newTx);
    setShowReceipt(true);

    // Wipe cart
    setCart([]);
    setUangDiterima(0);
    setNamaPelangganKasbon("");
  };

  // Filter shop catalog list
  const filteredCatalog = workspace.items.filter((item) => {
    return (
      item.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.barcode && item.barcode.toLowerCase().includes(searchTerm.toLowerCase())) ||
      item.kategori.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Share via WhatsApp String Generator
  const generateWhatsAppShare = () => {
    if (!completedTx) return;
    const phone = workspace.nomorWhatsApp || "";
    const itemsText = completedTx.items
      .map((it) => `- ${it.nama} x${it.qty} = Rp ${it.subtotal.toLocaleString("id-ID")}`)
      .join("%0A");

    let textStr = `*STRUK BELANJA - ${workspace.namaToko}*%0A`;
    textStr += `No. Transaksi: ${completedTx.id}%0A`;
    textStr += `Tanggal: ${new Date(completedTx.tanggal).toLocaleString(language === "id" ? "id-ID" : "en-US")}%0A`;
    textStr += `---------------------------%0A`;
    textStr += `${itemsText}%0A`;
    textStr += `---------------------------%0A`;
    textStr += `*TOTAL: Rp ${completedTx.total.toLocaleString("id-ID")}*%0A`;
    
    if (completedTx.jenis === "LUNAS") {
      textStr += `Bayar: Rp ${completedTx.uangDiterima.toLocaleString("id-ID")}%0A`;
      textStr += `Kembali: Rp ${completedTx.kembalian.toLocaleString("id-ID")}%0A`;
      textStr += `*STATUS: LUNAS*%0A`;
    } else {
      textStr += `*STATUS: KASBON (${completedTx.namaPelanggan})*%0A`;
    }
    textStr += `---------------------------%0A`;
    textStr += `${workspace.catatanStruk}%0A`;

    window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${textStr}`, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* View Header wrapper */}
      <div>
        <h2 className="text-2xl font-display font-semibold text-white">{t.cashier.title}</h2>
        <p className="text-slate-400 text-sm mt-0.5">{t.cashier.selectProducts}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Filter and Grid Catalogue Catalog (cols 7) */}
        <div className="lg:col-span-12 xl:col-span-7 bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm space-y-4">
          
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Input catalog filter */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                className="w-full bg-[#0F172A] border border-[#334155] pl-9 pr-4 py-2.5 rounded-xl text-slate-205 text-xs placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                placeholder={t.cashier.searchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm("")} 
                  className="absolute right-3 top-3 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick simulated Barcode inputs */}
            <form onSubmit={handleBarcodeSubmit} className="flex gap-2 shrink-0">
              <div className="relative w-44">
                <Scan className="absolute left-3 top-3 w-4 h-4 text-[#3B82F6]" />
                <input
                  ref={barcodeInputRef}
                  type="text"
                  className="w-full bg-[#0F172A] border border-blue-500/40 pl-9 pr-3 py-2.5 rounded-xl text-white font-mono text-xs placeholder-slate-650 focus:outline-none focus:border-blue-500"
                  placeholder="Barcode Scanner"
                  value={barcodeScan}
                  onChange={(e) => setBarcodeScan(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="px-3 bg-slate-800 hover:bg-slate-705 text-xs rounded-xl border border-[#334155] text-slate-300 cursor-pointer transition"
              >
                Scan
              </button>
            </form>
          </div>

          {/* Grid Catalog */}
          {filteredCatalog.length === 0 ? (
            <div className="text-center py-20 bg-[#1E293B]/20 rounded-xl border border-[#334155]/20 text-xs text-slate-500">
              {language === "id" ? "Katalog barang kosong atau pencarian tidak klop." : "Katalog is empty or search returns no match."}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {filteredCatalog.map((item) => {
                const outOfStock = item.stok <= 0;
                return (
                  <button
                    key={item.id}
                    disabled={outOfStock}
                    onClick={() => addToCart(item)}
                    className={`p-3 rounded-xl bg-[#0F172A]/70 text-left border border-[#334155]/40 hover:border-blue-500/50 transition cursor-pointer flex flex-col justify-between h-32 select-none group disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-[9px] font-mono font-medium text-slate-500">
                          {item.id}
                        </span>
                        <span className="px-1.5 py-0.5 text-[8px] rounded font-bold uppercase tracking-wider bg-slate-800 text-slate-400">
                          {item.kategori}
                        </span>
                      </div>
                      <h4 className="text-xs font-medium text-slate-200 mt-1 leading-tight line-clamp-2 group-hover:text-white">
                        {item.nama}
                      </h4>
                    </div>
                    <div className="flex justify-between items-end mt-2">
                      <span className="text-[10px] font-bold text-emerald-400 font-mono">
                        Rp {item.hargaJual.toLocaleString("id-ID")}
                      </span>
                      <span className={`text-[9px] font-mono font-bold ${item.stok <= 5 ? "text-amber-500" : "text-slate-500"}`}>
                        {t.cashier.stockLabel}: {item.stok}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Basket Shopping & Checkout panel */}
        <div className="lg:col-span-12 xl:col-span-5 bg-[#1E293B] p-5 rounded-2xl border border-[#334155]/40 text-sm flex flex-col justify-between min-h-[450px]">
          <div>
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-[#334155]/40">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#3B82F6]" />
                <span>{t.cashier.cartTitle}</span>
              </h3>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-xs text-rose-400 hover:text-rose-200 flex items-center gap-1.5 font-semibold transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{language === "id" ? "Kosongkan" : "Clear"}</span>
                </button>
              )}
            </div>

            {checkoutError && (
              <div className="p-3 bg-rose-950/40 border border-rose-500/50 rounded-lg text-rose-200 text-xs mb-4">
                {checkoutError}
              </div>
            )}

            {/* Cart Elements Scroll */}
            {cart.length === 0 ? (
              <div className="text-center py-16 text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
                <ShoppingCart className="w-10 h-10 text-slate-700 font-light" />
                <span>{t.cashier.cartEmpty}</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1 mb-4">
                {cart.map((item) => (
                  <div key={item.barang.id} className="p-2.5 bg-[#0F172A]/40 rounded-xl border border-[#334155]/20 flex items-center justify-between text-xs gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-100 truncate">{item.barang.nama}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                        @ Rp {item.barang.hargaJual.toLocaleString("id-ID")}
                      </p>
                    </div>

                    {/* Qty incrementors */}
                    <div className="flex items-center gap-2 bg-[#0F172A] p-1 rounded-lg border border-[#334155]">
                      <button
                        onClick={() => decreaseCartQty(item.barang.id)}
                        className="p-1 hover:bg-slate-800 text-slate-400 rounded transition cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold text-white px-1 text-center min-w-[20px]">{item.qty}</span>
                      <button
                        onClick={() => addToCart(item.barang)}
                        className="p-1 hover:bg-slate-800 text-slate-400 rounded transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[70px]">
                      <p className="font-mono font-bold text-slate-200">
                        Rp {(item.barang.hargaJual * item.qty).toLocaleString("id-ID")}
                      </p>
                      <button
                        onClick={() => removeFromCart(item.barang.id)}
                        className="text-[10px] text-slate-500 hover:text-rose-400 transition inline-block mt-0.5 cursor-pointer"
                      >
                        {language === "id" ? "Hapus" : "Remove"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Checkout Sticky actions block */}
          <div className="pt-4 border-t border-[#334155]/40 mt-4 space-y-4">
            <div className="flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-400">{t.cashier.totalBelanja}:</span>
              <span className="text-2xl font-mono font-bold text-[#F8FAFC]">
                Rp {totalBelanja.toLocaleString("id-ID")}
              </span>
            </div>

            {/* Transaction Type selection widget */}
            <div className="grid grid-cols-2 gap-2 bg-[#0F172A] p-1 rounded-xl border border-[#334155]/60 mb-2">
              <button
                type="button"
                onClick={() => {
                  setIsKasbon(false);
                  setCheckoutError("");
                }}
                className={`py-2 text-xs rounded-lg font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  !isKasbon
                    ? "bg-[#3B82F6] text-white shadow-md shadow-blue-500/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{t.cashier.cashPayment}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsKasbon(true);
                  setCheckoutError("");
                }}
                className={`py-2 text-xs rounded-lg font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  isKasbon
                    ? "bg-[#F59E0B] text-white shadow-md shadow-amber-500/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>{t.cashier.kasbonPayment}</span>
              </button>
            </div>

            {/* Dynamic Inputs according to toggle */}
            {!isKasbon ? (
              /* BAYAR LUNAS input panel */
              <div className="space-y-3 bg-[#0F172A]/50 p-3 rounded-xl border border-[#334155]/40">
                <div className="flex justify-between items-center gap-2">
                  <label className="text-xs font-semibold uppercase text-slate-400 block shrink-0">{t.cashier.amountReceived} (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    className="flex-1 bg-[#0F172A] border border-[#334155]/60 rounded-lg px-2 py-1 text-right text-sm font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                    value={uangDiterima === 0 ? "" : uangDiterima}
                    onChange={(e) => setUangDiterima(Math.max(0, parseInt(e.target.value) || 0))}
                    placeholder={language === "id" ? "Bayar tunai" : "Cash paid"}
                  />
                </div>
                {uangDiterima > 0 && (
                  <div className="flex justify-between items-center pt-1.5 border-t border-[#334155]/20 text-xs">
                    <span className="text-slate-400">{t.cashier.change}:</span>
                    <span className={`font-mono font-bold ${kembalian < 0 ? "text-rose-450" : "text-[#22C55E]"}`}>
                      {kembalian < 0 
                        ? `- Rp ${Math.abs(kembalian).toLocaleString("id-ID")} (${language === "id" ? "Kurang" : "Insufficient"})` 
                        : `Rp ${kembalian.toLocaleString("id-ID")}`
                      }
                    </span>
                  </div>
                )}
                {/* Fast Cash helpers */}
                <div className="flex justify-between gap-1">
                  {[totalBelanja, 10000, 20000, 50000, 100000].map((cash, idx) => {
                    let itemVal = cash;
                    if (cash === totalBelanja) {
                      itemVal = totalBelanja;
                    } else if (cash < totalBelanja) {
                      return null; // skip smaller suggestions
                    }
                    if (itemVal <= 0) return null;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setUangDiterima(itemVal)}
                        className="py-1 px-1.5 bg-[#0F172A] border border-[#334155] hover:bg-[#1E293B] text-[10px] rounded text-slate-300 font-mono truncate cursor-pointer"
                      >
                        {cash === totalBelanja ? (language === "id" ? "Pas" : "Exact") : `Rp ${cash.toLocaleString("id-ID")}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* KASBON input panel */
              <div className="space-y-2 bg-[#0F172A]/50 p-3 rounded-xl border border-[#334155]/40 text-xs">
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-400 block mb-1">{t.cashier.customerName} *</label>
                  <input
                    type="text"
                    className="w-full bg-[#0F172A] border border-[#334155] rounded-lg px-3 py-2 text-white placeholder-slate-600 focus:outline-none"
                    placeholder={t.cashier.customerNamePlaceholder}
                    value={namaPelangganKasbon}
                    onChange={(e) => setNamaPelangganKasbon(e.target.value)}
                  />
                  <p className="text-[10px] text-amber-500 mt-1">
                    {language === "id" 
                      ? `Sistem akan mencatat sisa hutang Rp ${totalBelanja.toLocaleString("id-ID")} di riwayat kasbon.` 
                      : `App will log an outstanding debt of Rp ${totalBelanja.toLocaleString("id-ID")} under this name.`}
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className={`w-full py-3.5 text-white font-bold rounded-xl shadow-lg transition uppercase font-display text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                cart.length === 0
                  ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                  : isKasbon
                  ? "bg-[#F59E0B] hover:bg-[#D97706] shadow-amber-500/10"
                  : "bg-[#22C55E] hover:bg-[#16A34A] shadow-emerald-500/10"
              }`}
            >
              <CheckCircle className="w-5 h-5" />
              <span>{isKasbon ? (language === "id" ? "Simpan Kasbon" : "Save Kasbon Debt") : (language === "id" ? "Simpan & Cetak Struk" : "Save & Print Receipt")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* STRUK RECEIPT POPUP DIALOG */}
      {showReceipt && completedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg bg-[#1E293B] rounded-2xl border border-[#334155]/60 shadow-2xl p-6 text-sm flex flex-col justify-between my-8 max-h-[90vh]">
            
            {/* Receipts format & Paper width selections */}
            <div className="no-print bg-[#0F172A] p-2 rounded-xl mb-4 flex items-center justify-between text-xs border border-[#334155]/40 text-slate-350">
              <span className="font-semibold text-slate-300">{language === "id" ? "Format Kertas:" : "Paper Format:"}</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setReceiptPaperSize("58")}
                  className={`px-3 py-1 bg-slate-850 rounded text-xs font-semibold cursor-pointer ${
                    receiptPaperSize === "58" ? "bg-[#3B82F6] text-white" : "text-slate-400"
                  }`}
                >
                  Thermal 58mm
                </button>
                <button
                  onClick={() => setReceiptPaperSize("80")}
                  className={`px-3 py-1 bg-slate-850 rounded text-xs font-semibold cursor-pointer ${
                    receiptPaperSize === "80" ? "bg-[#3B82F6] text-white" : "text-slate-400"
                  }`}
                >
                  Thermal 80mm
                </button>
                <button
                  onClick={() => setReceiptPaperSize("inkjet")}
                  className={`px-3 py-1 bg-slate-850 rounded text-xs font-semibold cursor-pointer ${
                    receiptPaperSize === "inkjet" ? "bg-[#3B82F6] text-white" : "text-slate-400"
                  }`}
                >
                  Inkjet / Laser A4
                </button>
              </div>
            </div>

            {/* Receipt Content Area. Will be isolated for Printing */}
            <div
              id="struk-print-target"
              className={`bg-white text-slate-900 p-6 mx-auto rounded-lg shadow-inner overflow-y-auto max-h-[50vh] ${
                receiptPaperSize === "58" 
                  ? "w-[280px] text-[11px] font-mono leading-tight" 
                  : receiptPaperSize === "80"
                  ? "w-[360px] text-[12px] font-mono leading-tight"
                  : "w-full text-sm font-sans"
              }`}
            >
              {/* Receipt Header logo block */}
              <div className="text-center pb-4 border-b border-dashed border-slate-300">
                {workspace.logoToko ? (
                  <img
                    src={workspace.logoToko}
                    alt="Logo"
                    className="w-12 h-12 mx-auto mb-1 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="inline-flex w-10 h-10 rounded-full bg-slate-100 text-[#3B82F6] items-center justify-center font-display font-black text-lg mb-1 leading-none border">
                    K
                  </div>
                )}
                <h4 className="font-display font-semibold uppercase text-sm text-slate-900 tracking-tight">
                  {workspace.namaToko}
                </h4>
                <p className="text-[10px] text-slate-500 font-sans">{workspace.namaPemilik}</p>
                {workspace.nomorWhatsApp && (
                  <p className="text-[10px] text-slate-500 font-sans">WA: {workspace.nomorWhatsApp}</p>
                )}
              </div>

              {/* Receipt transaction meta details */}
              <div className="py-3 text-[10px] text-slate-600 border-b border-dashed border-slate-300 space-y-1 font-mono">
                <div className="flex justify-between">
                  <span>No. Struk:</span>
                  <span className="font-semibold text-slate-900">{completedTx.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal:</span>
                  <span>{new Date(completedTx.tanggal).toLocaleString(language === "id" ? "id-ID" : "en-US", { hour12: false })}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir:</span>
                  <span>{completedTx.operator}</span>
                </div>
                {completedTx.jenis === "KASBON" && (
                  <div className="flex justify-between text-amber-700">
                    <span>Pelanggan:</span>
                    <span className="font-bold">{completedTx.namaPelanggan}</span>
                  </div>
                )}
              </div>

              {/* Items lists */}
              <div className="py-3 border-b border-dashed border-slate-300">
                <table className="w-full text-left font-mono text-[10px]">
                  <tbody>
                    {completedTx.items.map((it, idx) => (
                      <tr key={idx} className="align-top">
                        <td className="py-1">
                          <div>
                            <p className="font-semibold text-slate-850">{it.nama}</p>
                            <p className="text-slate-500 font-normal">
                              {it.qty} x Rp {it.hargaJual.toLocaleString("id-ID")}
                            </p>
                          </div>
                        </td>
                        <td className="py-1 text-right valign-bottom font-bold text-slate-900">
                          Rp {it.subtotal.toLocaleString("id-ID")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pricing breakdown */}
              <div className="py-3 text-[11px] font-mono space-y-1 text-slate-700">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>TOTAL:</span>
                  <span>Rp {completedTx.total.toLocaleString("id-ID")}</span>
                </div>

                {completedTx.jenis === "LUNAS" ? (
                  <>
                    <div className="flex justify-between">
                      <span>Uang Tunai:</span>
                      <span>Rp {completedTx.uangDiterima.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1">
                      <span>KEMBALIAN:</span>
                      <span>Rp {completedTx.kembalian.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="text-center mt-3 pt-1 text-[9px] bg-emerald-50 text-emerald-800 rounded font-bold uppercase py-1 border border-emerald-200">
                      STATUS: LUNAS
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-amber-700 font-bold border-t border-slate-200 pt-1">
                      <span>SISA HUTANG:</span>
                      <span>Rp {completedTx.total.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="text-center mt-3 pt-1 text-[9px] bg-amber-50 text-amber-805 rounded font-bold uppercase py-1 border border-amber-200">
                      STATUS: KASBON
                    </div>
                  </>
                )}
              </div>

              {/* Receipt Footer Catatan */}
              <div className="text-center pt-3 border-t border-dashed border-slate-300 text-[10px] text-slate-500 font-sans select-none italic">
                {workspace.catatanStruk}
              </div>
            </div>

            {/* Receipt Modal controls */}
            <div className="no-print mt-5 pt-4 border-t border-[#334155]/40 flex flex-wrap gap-2 justify-between">
              <div className="flex gap-2">
                {/* Print button using browser window print */}
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer font-sans"
                >
                  <Printer className="w-4 h-4" />
                  <span>{language === "id" ? "Print Langsung" : "Print Receipt"}</span>
                </button>
                
                {/* Send via WA */}
                {workspace.nomorWhatsApp ? (
                  <button
                    onClick={generateWhatsAppShare}
                    className="px-4 py-2 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer font-sans"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{language === "id" ? "Kirim WA" : "WhatsApp"}</span>
                  </button>
                ) : null}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setShowReceipt(false)}
                  className="px-4 py-2 bg-[#334155] hover:bg-[#475569] text-slate-300 rounded-lg text-xs transition cursor-pointer flex items-center gap-1 font-sans"
                >
                  <X className="w-4 h-4" />
                  <span>{t.common.close}</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
