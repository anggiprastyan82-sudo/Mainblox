import React, { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getFirebaseErrorMessageID } from '../lib/format';
import type { AppRoute } from '../types';
import { MainbloxLogo } from '../components/MainbloxArtwork';

export function LoginPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { loginWithEmail, loginWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      showToast('Berhasil masuk!', 'success');
      navigate({ page: 'account' });
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    try {
      await loginWithGoogle();
      showToast('Berhasil masuk dengan Google!', 'success');
      navigate({ page: 'account' });
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-8 pb-12">
      <div className="bg-white comic-card rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <MainbloxLogo className="w-12 h-12" />
          <h1 className="mt-3 font-display text-3xl font-bold text-[#0C331D]">Masuk ke MAINBLOX</h1>
          <p className="mt-1 text-xs text-[#4A6B57]">
            Login bersifat opsional — Anda tetap bisa beli tanpa akun!
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-5 w-full comic-btn rounded-2xl bg-white hover:bg-[#E9FAEF] py-3 text-sm font-bold text-[#0C331D] flex items-center justify-center gap-2 cursor-pointer"
        >
          Masuk dengan Google
        </button>

        <div className="my-4 flex items-center gap-3 text-xs font-semibold text-[#789685]">
          <div className="flex-1 h-px bg-[#D7F0DF]" />
          atau dengan email
          <div className="flex-1 h-px bg-[#D7F0DF]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="nama@email.com"
              className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#0C331D]">Password</label>
              <button
                type="button"
                onClick={() => navigate({ page: 'forgot-password' })}
                className="text-xs font-bold text-[#15B853] hover:underline"
              >
                Lupa Password?
              </button>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] py-3 text-sm font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Masuk
          </button>
        </form>

        <p className="mt-5 text-center text-xs font-semibold text-[#4A6B57]">
          Belum punya akun?{' '}
          <button
            type="button"
            onClick={() => navigate({ page: 'register' })}
            className="font-bold text-[#15B853] hover:underline"
          >
            Daftar sekarang
          </button>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { registerWithEmail, loginWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Nama lengkap minimal 2 karakter.', 'warning');
      return;
    }
    if (password.length < 6) {
      showToast('Password minimal 6 karakter.', 'warning');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Konfirmasi password tidak sama.', 'warning');
      return;
    }
    setLoading(true);
    try {
      await registerWithEmail(fullName, email, password);
      showToast('Akun berhasil dibuat! Silakan cek email untuk verifikasi.', 'success');
      navigate({ page: 'account' });
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-8 pb-12">
      <div className="bg-white comic-card rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <MainbloxLogo className="w-12 h-12" />
          <h1 className="mt-3 font-display text-3xl font-bold text-[#0C331D]">Daftar Akun</h1>
          <p className="mt-1 text-xs text-[#4A6B57]">
            Simpan riwayat pesanan dan terima notifikasi status otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            setLoading(true);
            try {
              await loginWithGoogle();
              showToast('Berhasil masuk dengan Google!', 'success');
              navigate({ page: 'account' });
            } catch (err) {
              showToast(getFirebaseErrorMessageID(err), 'error');
            } finally {
              setLoading(false);
            }
          }}
          disabled={loading}
          className="mt-5 w-full comic-btn rounded-2xl bg-white hover:bg-[#E9FAEF] py-3 text-sm font-bold text-[#0C331D] cursor-pointer"
        >
          Daftar / Masuk dengan Google
        </button>

        <div className="my-4 flex items-center gap-3 text-xs font-semibold text-[#789685]">
          <div className="flex-1 h-px bg-[#D7F0DF]" />
          atau daftar dengan email
          <div className="flex-1 h-px bg-[#D7F0DF]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Nama Lengkap</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={100}
              placeholder="Nama Anda"
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="nama@email.com"
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Minimal 6 karakter"
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0C331D]">Konfirmasi Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="Ulangi password"
              className="mt-1 w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] py-3 text-sm font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Buat Akun
          </button>
        </form>

        <p className="mt-5 text-center text-xs font-semibold text-[#4A6B57]">
          Sudah punya akun?{' '}
          <button
            type="button"
            onClick={() => navigate({ page: 'login' })}
            className="font-bold text-[#15B853] hover:underline"
          >
            Masuk di sini
          </button>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage({ navigate }: { navigate: (next: AppRoute) => void }) {
  const { resetPassword } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await resetPassword(email);
      setSent(true);
      showToast('Link reset password telah dikirim ke email Anda.', 'success');
    } catch (err) {
      showToast(getFirebaseErrorMessageID(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-8 pb-12">
      <div className="bg-white comic-card rounded-3xl p-6 sm:p-7">
        <h1 className="font-display text-2xl font-bold text-[#0C331D]">Reset Password</h1>
        <p className="mt-1 text-xs text-[#4A6B57]">
          Masukkan email terdaftar untuk menerima tautan reset password.
        </p>

        {sent ? (
          <div className="mt-5 rounded-2xl bg-[#E9FAEF] border-2 border-[#0C331D] p-4 text-center">
            <MailCheck className="w-8 h-8 mx-auto text-[#15B853]" />
            <p className="mt-2 text-sm font-bold text-[#0C331D]">Email Terkirim!</p>
            <p className="mt-1 text-xs text-[#2D503B]">
              Periksa kotak masuk atau folder spam pada {email}.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="nama@email.com"
              className="w-full rounded-xl border-2 border-[#0C331D] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#15B853]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full comic-btn rounded-2xl bg-[#15B853] py-3 text-sm font-bold text-white flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Kirim Link Reset
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate({ page: 'login' })}
          className="mt-5 w-full text-center text-xs font-bold text-[#15B853] hover:underline"
        >
          Kembali ke Login
        </button>
      </div>
    </div>
  );
}
