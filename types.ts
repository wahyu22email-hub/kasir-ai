/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = "PEMILIK" | "ADMIN" | "KASIR";

export interface SubUser {
  id: string;
  nama: string;
  email: string;
  password?: string;
  role: UserRole;
}

export interface WorkspaceData {
  namaPemilik: string;
  namaToko: string;
  emailOwner: string; // The primary owner email
  logoToko?: string; // base64 or placeholder url
  nomorWhatsApp: string;
  catatanStruk: string;
  items: Barang[];
  transactions: Transaction[];
  barangMasuk: BarangMasukLog[];
  kasbons: Kasbon[];
  logs: LogAktivitas[];
  subUsers: SubUser[]; // Additional users created by PEMILIK
}

export interface AuthSession {
  email: string;
  nama: string;
  role: UserRole;
  ownerEmail: string; // All subUsers reference the same ownerEmail for database workspace
}

export interface Barang {
  id: string; // E.g., BAR-001 or barcode
  nama: string;
  kategori: string;
  hargaModal: number;
  hargaJual: number;
  stok: number;
  barcode?: string;
  tanggalDibuat: string;
  tanggalDiubah: string;
}

export interface BarangMasukLog {
  id: string;
  barangId: string;
  namaBarang: string;
  jumlahMasuk: number;
  hargaModal: number;
  tanggal: string;
}

export interface CartItem {
  barang: Barang;
  qty: number;
}

export interface TransactionItem {
  barangId: string;
  nama: string;
  qty: number;
  hargaModal: number;
  hargaJual: number;
  subtotal: number;
}

export interface Transaction {
  id: string; // Number Struk: TX-xxxxxxxxxx
  items: TransactionItem[];
  total: number;
  uangDiterima: number;
  kembalian: number;
  tanggal: string; // ISO String
  jenis: "LUNAS" | "KASBON";
  namaPelanggan?: string;
  operator: string; // Who performed this
}

export interface CicilanLog {
  id: string;
  nominalBayar: number;
  tanggalBayar: string;
}

export type KasbonStatus = "BELUM BAYAR" | "CICILAN" | "LUNAS" | "DIHAPUS";

export interface Kasbon {
  id: string; // KB-xxxxxxxxx
  namaPelanggan: string;
  tanggalKasbon: string;
  totalHutang: number;
  totalDibayar: number;
  sisaHutang: number;
  status: KasbonStatus;
  riwayatCicilan: CicilanLog[];
  riwayatPenghapusan?: {
    tanggal: string;
    pengguna: string; // Who deleted it
  };
}

export interface LogAktivitas {
  id: string;
  tanggal: string; // YYYY-MM-DD
  jam: string;     // HH:mm:ss
  pengguna: string;
  aktivitas: string;
}

export interface AIAnalysisResult {
  barangTerlaris: string;
  barangMenguntungkan: string;
  barangJarangTerjual: string;
  prediksiStokHabis: string;
  kasbonTerbesar: string;
  pelangganHutangTerbesar: string;
  ringkasanHariIni: string;
  ringkasanBulanIni: string;
  analisisPenjualan: string;
  analisisKeuntungan: string;
  rekomendasiAI: string;
}
