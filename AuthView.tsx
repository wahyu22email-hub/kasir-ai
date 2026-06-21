import React, { useState } from "react";
import { registerUser, loginUser } from "../db";
import { AuthSession } from "../types";
import { motion } from "motion/react";
import { Store, User, Mail, Lock, LogIn, UserPlus, Eye, EyeOff, Phone } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface AuthViewProps {
  onAuthSuccess: (session: AuthSession) => void;
}

export default function AuthView({ onAuthSuccess }: AuthViewProps) {
  const { language, setLanguage, t } = useLanguage();
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Login & Register Form States
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [password, setPassword] = useState("");
  const [namaPemilik, setNamaPemilik] = useState(""); // Used as Username
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  // Forgot password flow states
  const [isForgot, setIsForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!emailOrUsername || !password) {
      setError(t.auth.missingFields);
      return;
    }

    const res = loginUser(emailOrUsername, password);
    if (res.success && res.session) {
      setSuccess(language === "id" ? "Login berhasil! Memuat dasbor..." : "Login successful! Loading dashboard...");
      setTimeout(() => {
        onAuthSuccess(res.session!);
      }, 800);
    } else {
      setError(res.error || t.auth.invalidCreds);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!namaPemilik || !email || !password || !phoneNumber) {
      setError(t.auth.missingFields);
      return;
    }

    if (password.length < 6) {
      setError(language === "id" ? "Password minimal harus 6 karakter!" : "Password must be at least 6 characters!");
      return;
    }

    const res = registerUser(namaPemilik, email, password, phoneNumber);
    if (res.success && res.session) {
      setSuccess(t.auth.regSuccess);

      // Secure background async call to proxy endpoint sending email with details
      fetch("/api/send-registration-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          username: namaPemilik.trim(),
          password: password,
          phone: phoneNumber.trim()
        })
      })
      .then((r) => r.json())
      .then((data) => console.log("Mail transaction output trace:", data))
      .catch((err) => console.error("Mail network transaction failure:", err));

      setTimeout(() => {
        onAuthSuccess(res.session!);
      }, 2500);
    } else {
      setError(res.error || (language === "id" ? "Gagal pendaftaran." : "Failed to register."));
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setSuccess(language === "id" ? `Instruksi pengaturan ulang password telah dikirim ke ${forgotEmail} (Simulasi)` : `Password reset instructions sent to ${forgotEmail} (Simulated)`);
    setForgotEmail("");
    setTimeout(() => {
      setIsForgot(false);
      setSuccess("");
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#1E293B] rounded-2xl shadow-2xl overflow-hidden border border-[#334155]/60 relative">
        {/* Floating Pre-Login Language Selector */}
        <div className="absolute top-4 right-4 flex bg-slate-800/80 p-0.5 rounded-lg border border-slate-700/50 z-20">
          <button
            onClick={() => setLanguage("id")}
            type="button"
            className={`px-2 py-1 text-[9px] font-bold rounded-md transition cursor-pointer ${
              language === "id"
                ? "bg-[#3B82F6] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            ID
          </button>
          <button
            onClick={() => setLanguage("en")}
            type="button"
            className={`px-2 py-1 text-[9px] font-bold rounded-md transition cursor-pointer ${
              language === "en"
                ? "bg-[#3B82F6] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            EN
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {/* App Brand Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#3B82F6] text-white shadow-lg mb-3">
              <Store className="w-9 h-9" />
            </div>
            <h1 id="app-brand-title" className="text-3xl font-display font-semibold tracking-tight">{t.auth.title}</h1>
            <p className="text-[#94A3B8] font-sans text-sm mt-1">{t.auth.subtitle}</p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-500/50 text-red-200 text-sm flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              {error}
            </motion.div>
          )}

          {success && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/50 text-emerald-200 text-sm flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-[#22C55E]"></span>
              {success}
            </motion.div>
          )}

          {isForgot ? (
            /* Forgot Password view */
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <h2 className="text-lg font-semibold text-white mb-2">{t.auth.forgotTitle}</h2>
              <p className="text-sm text-slate-400 mb-4">{t.auth.forgotSub}</p>
              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">{t.auth.emailLabel}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder="nama@email.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsForgot(false)}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 font-medium transition cursor-pointer"
                >
                  {t.auth.forgotBackBtn}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium transition cursor-pointer"
                >
                  {t.auth.forgotResetBtn}
                </button>
              </div>
            </form>
          ) : isLogin ? (
            /* Login Form */
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">
                  {language === "id" ? "Email atau Username" : "Email or Username"}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder={language === "id" ? "Masukkan email atau username" : "Enter email or username"}
                    value={emailOrUsername}
                    onChange={(e) => setEmailOrUsername(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-sm font-medium text-slate-300">{t.auth.passwordLabel}</label>
                  <button
                    type="button"
                    onClick={() => setIsForgot(true)}
                    className="text-xs text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    {t.auth.forgotBtn}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    className="w-full pl-10 pr-10 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                id="login-submit-button"
                className="w-full py-3 px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white font-medium shadow-lg hover:shadow-blue-500/20 transition flex items-center justify-center gap-2 cursor-pointer mt-6"
              >
                <LogIn className="w-5 h-5" />
                <span>{t.auth.loginBtn}</span>
              </button>

              <p className="text-center text-xs text-[#94A3B8] mt-6">
                {language === "id" ? "Belum punya akun?" : "Don't have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(false);
                    setError("");
                    setSuccess("");
                  }}
                  className="text-[#3B82F6] font-semibold hover:underline cursor-pointer"
                >
                  {language === "id" ? "Daftar Sekarang" : "Register Now"}
                </button>
              </p>
            </form>
          ) : (
            /* Register Form: Username, Email, Password, Phone Number */
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">{t.auth.ownerNameLabel}</label>
                <div className="relative">
                  <User className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder={language === "id" ? "Masukkan username Anda" : "Enter your username"}
                    value={namaPemilik}
                    onChange={(e) => setNamaPemilik(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">{t.auth.emailLabel}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">{t.auth.phoneLabel}</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder="628xxxxxxxxxx"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-300 block mb-1">{t.auth.passwordLabel}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
                  <input
                    type="password"
                    className="w-full pl-10 pr-4 py-3 bg-[#0F172A] border border-[#334155] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6] transition"
                    placeholder={language === "id" ? "Min. 6 karakter" : "Min. 6 chars"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                id="register-submit-button"
                className="w-full py-3 px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white font-medium shadow-lg hover:shadow-emerald-500/20 transition flex items-center justify-center gap-2 cursor-pointer mt-6"
              >
                <UserPlus className="w-5 h-5" />
                <span>{t.auth.registerBtn}</span>
              </button>

              <p className="text-center text-xs text-[#94A3B8] mt-6">
                {language === "id" ? "Sudah punya akun?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(true);
                    setError("");
                    setSuccess("");
                  }}
                  className="text-[#3B82F6] font-semibold hover:underline cursor-pointer"
                >
                  {language === "id" ? "Masuk di sini" : "Login here"}
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
