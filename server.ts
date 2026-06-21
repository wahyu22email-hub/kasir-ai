import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "20mb" }));

// Helper to safely get the Gemini AI client
function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// REST route to send registration credentials via Google Apps Script Mail Web App
app.post("/api/send-registration-email", async (req, res) => {
  try {
    const { email, username, password, phone } = req.body;

    if (!email || !username || !password) {
      return res.status(400).json({ status: "error", error: "Missing required fields" });
    }

    const scriptUrl = "https://script.google.com/macros/s/AKfycbwPxGwJTF76jmmlTD3uKNwsbPv7dTsiFzDK63XB83b2rBIBn4YUEZZqJG5LuyWF-J6nhQ/exec";

    // Prepare complete payload to fit any standard structured or unstructured Apps Script mail receivers
    const payload = {
      to: email,             // standard destination
      email: email,          // alternate destination key
      subject: "Selamat! Detail Akun KASIR AI Anda", // subject email
      username: username,
      password: password,
      phone: phone || "-",
      body: `Selamat! Registrasi KASIR AI Anda berhasil.\n\nBerikut detail akun Anda:\n- Username: ${username}\n- Email: ${email}\n- Kata Sandi: ${password}\n- No. Telepon: ${phone || "-"}\n\nSilakan gunakan detail di atas untuk masuk ke sistem KASIR AI.\n\nTerima kasih,\nTim KASIR AI`,
      message: `Selamat! Registrasi KASIR AI Anda berhasil.\n\nBerikut detail akun Anda:\n- Username: ${username}\n- Email: ${email}\n- Kata Sandi: ${password}\n- No. Telepon: ${phone || "-"}\n\nSilakan gunakan detail di atas untuk masuk ke sistem KASIR AI.\n\nTerima kasih,\nTim KASIR AI`
    };

    console.log(`Sending registration credentials for ${username} to script URL...`);

    // Using native node fetch with redirect following (as Apps Script will output 302/307 redirects to googleusercontent)
    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      redirect: "follow"
    });

    const respText = await response.text();
    console.log("Apps Script Response status:", response.status, "body:", respText);

    return res.json({ status: "success", googleResponse: respText });
  } catch (error: any) {
    console.error("Error invoking Apps Script email webhook:", error);
    // Return success warning to the client so registering is never blocked if network drops
    return res.json({ status: "warning", error: error.message });
  }
});

// REST route for MODUL ANALISIS AI
app.post("/api/analyze", async (req, res) => {
  try {
    const { items, transactions, kasbons, language = "id" } = req.body;

    const ai = getAIClient();
    if (!ai) {
      // In case GEMINI_API_KEY is not defined, we provide high quality offline/heuristic insights
      // so the app remains perfectly functional, and notify the user about setting up the secret.
      console.warn("GEMINI_API_KEY is missing or using default placeholder. Providing smart heuristic insights.");
      return res.json(generateHeuristicInsights(items || [], transactions || [], kasbons || []));
    }

    const itemsSummary = (items || []).map((i: any) => ({
      id: i.id,
      nama: i.nama,
      kategori: i.kategori,
      stok: i.stok,
      hargaModal: i.hargaModal,
      hargaJual: i.hargaJual,
    }));

    const transactionsSummary = (transactions || []).map((t: any) => ({
      items: t.items.map((item: any) => ({
        nama: item.nama,
        qty: item.qty,
        hargaJual: item.hargaJual,
        hargaModal: item.hargaModal,
        subtotal: item.subtotal,
      })),
      tanggal: t.tanggal,
      total: t.total,
      jenis: t.jenis,
    }));

    const kasbonsSummary = (kasbons || []).filter((k: any) => k.status !== "DIHAPUS").map((k: any) => ({
      namaPelanggan: k.namaPelanggan,
      totalHutang: k.totalHutang,
      totalDibayar: k.totalDibayar,
      sisaHutang: k.sisaHutang,
      status: k.status,
      tanggal: k.tanggal,
    }));

    const prompt = `Anda adalah sistem kecerdasan buatan kasir warung modern 'KASIR AI'.
Lakukan analisis cerdas dan berikan rekomendasi operasional untuk toko berdasarkan data berikut.

DATA TOKO:
- Daftar Barang: ${JSON.stringify(itemsSummary)}
- Riwayat Transaksi: ${JSON.stringify(transactionsSummary)}
- Data Kasbon: ${JSON.stringify(kasbonsSummary)}

Format respon HARUS dalam bentuk JSON murni dengan key sebagai berikut:
{
  "barangTerlaris": "Penjelasan detail barang paling laris berdasarkan jumlah terjual.",
  "barangMenguntungkan": "Penjelasan barang yang memberikan total keuntungan terbesar.",
  "barangJarangTerjual": "Daftar barang yang jarang terjual atau mengendap beserta sarannya.",
  "prediksiStokHabis": "Prediksi barang yang akan segera habis stoknya beserta perkiraan waktunya.",
  "kasbonTerbesar": "Informasi pelanggan dengan kasbon tunggal terbesar dan statusnya.",
  "pelangganHutangTerbesar": "Pelanggan dengan akumulasi hutang paling besar dan himbauan/saran penagihan.",
  "ringkasanHariIni": "Ringkasan performa penjualan dan kasbon untuk hari ini.",
  "ringkasanBulanIni": "Ringkasan performa penjualan bulanan serta tren usaha.",
  "analisisPenjualan": "Analisis perilaku belanja pelanggan dan saran optimalisasi rute penjualan.",
  "analisisKeuntungan": "Analisis margin keuntungan dan rekomendasi penyesuaian harga atau produk.",
  "rekomendasiAI": "Rekomendasi taktis/strategis AI secara umum untuk meningkatkan pendapatan warung."
}

Pastikan respon dalam Bahasa Indonesia yang ramah, sopan, sederhana, dan mudah dipahami oleh pemilik warung. Jangan berikan pengantar atau tanda di luar JSON murni.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const text = response.text || "{}";
    try {
      const parsed = JSON.parse(text);
      res.json(parsed);
    } catch (parseError) {
      console.error("Failed to parse Gemini response as JSON:", text);
      // Fallback if formatting was not perfect
      res.json(generateHeuristicInsights(items || [], transactions || [], kasbons || []));
    }
  } catch (error: any) {
    console.error("Gemini analysis error:", error);
    res.status(500).json({ error: error.message || "Gagal melakukan analisis AI." });
  }
});

// Heuristic fallback matching the required return schema exactly
function generateHeuristicInsights(items: any[], transactions: any[], kasbons: any[]) {
  // Aggregate sales
  const salesMap: Record<string, { qty: number; revenue: number; profit: number }> = {};
  transactions.forEach((t) => {
    t.items?.forEach((item: any) => {
      if (!salesMap[item.nama]) {
        salesMap[item.nama] = { qty: 0, revenue: 0, profit: 0 };
      }
      salesMap[item.nama].qty += item.qty || 0;
      salesMap[item.nama].revenue += (item.qty || 0) * (item.hargaJual || 0);
      salesMap[item.nama].profit += (item.qty || 0) * ((item.hargaJual || 0) - (item.hargaModal || 0));
    });
  });

  const sortedByQty = Object.entries(salesMap).sort((a, b) => b[1].qty - a[1].qty);
  const sortedByProfit = Object.entries(salesMap).sort((a, b) => b[1].profit - a[1].profit);

  const bestSeller = sortedByQty.length > 0 ? `${sortedByQty[0][0]} (${sortedByQty[0][1].qty} pcs)` : "Belum ada transaksi.";
  const topProfit = sortedByProfit.length > 0 ? `${sortedByProfit[0][0]} (Untung: Rp ${(sortedByProfit[0][1].profit).toLocaleString("id-ID")})` : "Belum ada transaksi.";

  // Less sold
  const unsoldItems = items.filter((item) => !salesMap[item.nama]).slice(0, 3).map((it) => it.nama).join(", ");
  const leastSold = unsoldItems.length > 0 ? `${unsoldItems} (Belum ada penjualan terbaru)` : "Semua item terjual dengan baik.";

  // Low Stock
  const lowStokList = items.filter((it) => it.stok <= 5).map((it) => `${it.nama} (Sisa ${it.stok})`).join(", ");
  const runningOut = lowStokList.length > 0 ? `${lowStokList}. Segera lakukan pemesanan ulang ke distributor.` : "Stok semua barang aman dan melimpah.";

  // Kasbon
  const activeKasbon = kasbons.filter((k) => k.status !== "DIHAPUS" && k.sisaHutang > 0);
  const sortedKasbon = [...activeKasbon].sort((a, b) => b.sisaHutang - a.sisaHutang);

  const highestDebt = sortedKasbon.length > 0 ? `${sortedKasbon[0].namaPelanggan} (Sisa Sisa Hutang: Rp ${sortedKasbon[0].sisaHutang.toLocaleString("id-ID")})` : "Tidak ada kasbon aktif.";

  return {
    barangTerlaris: `Produk terlaris saat ini adalah ${bestSeller}. Pertahankan ketersediaan produk ini agar pelanggan tidak kecewa.`,
    barangMenguntungkan: `Produk yang paling menguntungkan adalah ${topProfit}. Mengingat marginnya tinggi, buat posisi pajangnya menarik perhatian pelanggan.`,
    barangJarangTerjual: `Item berikut jarang disentuh pelanggan: ${leastSold}. Pertimbangkan memberi diskon bundle demi memperlancar kas masuk.`,
    prediksiStokHabis: `Berdasarkan sisa stok, item ini perlu di-restock segera: ${runningOut}`,
    kasbonTerbesar: sortedKasbon.length > 0 
      ? `Kasbon terbesar tercatat atas nama ${sortedKasbon[0].namaPelanggan} sebesar Rp ${sortedKasbon[0].sisaHutang.toLocaleString("id-ID")}.` 
      : "Tidak ada tagihan tertunggak saat ini. Semua catatan kasbon bersih.",
    pelangganHutangTerbesar: sortedKasbon.length > 0
      ? `Pelanggan ${sortedKasbon[0].namaPelanggan} memiliki akumulasi tagihan Rp ${sortedKasbon[0].sisaHutang.toLocaleString("id-ID")}. Disarankan untuk menyampaikan pengingat tagihan dengan santun via WhatsApp.`
      : "Luar biasa! Tidak ada hutang menumpuk, operasional warung sangat sehat.",
    ringkasanHariIni: `Penjualan hari ini berjalan stabil dengan total ${transactions.length} transaksi. Pastikan menyisihkan laba harian untuk modal berikutnya.`,
    ringkasanBulanIni: `Tren bulan ini stabil. Fokus memperbesar varian barang kebutuhan pokok harian karena perputarannya paling cepat dan menjamin kunjungan pelanggan konstan.`,
    analisisPenjualan: "Konsumen cenderung membeli produk kebutuhan primer di pagi hari dan cemilan/minuman di sore-malam hari. Sesuaikan pengaturan letak barang agar mudah digapai.",
    analisisKeuntungan: `Margin keuntungan rata-rata warung berada dalam kondisi cukup sehat. Pertahankan rasio modal dan harga jual demi mengimbangi inflasi pasar.`,
    rekomendasiAI: "Saran Utama KASIR AI: Tingkatkan promosi barang dengan margin besar menggunakan strategi bundling dengan barang kebutuhan pokok. Jaga catatan kasbon tetap terpantau agar modal tidak macet.",
    _isHeuristic: true
  };
}

// Vite integration middleware & static service
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server KASIR AI running on http://localhost:${PORT}`);
  });
}

startServer();
