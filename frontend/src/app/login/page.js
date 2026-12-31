"use client";

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  Phone,
  ArrowLeft,
  ArrowRight,
  ShieldAlert,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  Send,
} from 'lucide-react';
import authService, { getSafeNextPath } from '../../services/authService';
import LivioLogo from '../../components/Shared/LivioLogo';
import GoogleAuthButton from '../../components/Auth/GoogleAuthButton';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const callbackError = searchParams.get('error');

  const [mode, setMode] = useState('password'); // 'password' | 'phone' | 'magic'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    switch (callbackError) {
      case 'oauth_cancelled':
        return 'Google sign-in was cancelled. You can try again anytime.';
      case 'provider_disabled':
        return 'Google sign-in is not enabled yet on Supabase. Enable Google under Authentication, Providers, Google, or sign in with email.';
      case 'link_expired':
        return 'This sign-in link has expired. Please request a fresh link or sign in with password.';
      case 'redirect_mismatch':
        return 'Sign-in redirect URL is not allowed in Supabase Auth URL Configuration.';
      case 'auth_callback_failed':
        return 'Sign-in link expired or failed. Please try signing in again.';
      default:
        return null;
    }
  });
  const [infoMessage, setInfoMessage] = useState(null);
  const [needsConfirmEmail, setNeedsConfirmEmail] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setInterval(() => setOtpCooldown((c) => (c > 1 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [otpCooldown]);

  const redirectAfterLogin = (user) => {
    if (nextPath) {
      router.push(nextPath);
    } else if (user.role === 'ROLE_ADMIN' || user.role === 'ROLE_OWNER') {
      router.push('/admin');
    } else {
      router.push('/account');
    }
    router.refresh();
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    setNeedsConfirmEmail(false);
    try {
      const user = await authService.login(email, password);
      redirectAfterLogin(user);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
      if (err?.needsEmailConfirmation) setNeedsConfirmEmail(true);
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    setLoading(true);
    setError(null);
    try {
      await authService.resendConfirmation(email);
      setInfoMessage('Verification email sent. Please check your inbox and spam folder.');
      setNeedsConfirmEmail(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (loading || otpCooldown > 0) return;
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const fullPhone = `${countryCode}${phone.replace(/\D/g, '')}`;
      await authService.sendPhoneOtp(fullPhone);
      setOtpSent(true);
      setOtpCooldown(30);
      setInfoMessage(`OTP sent to ${fullPhone}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const fullPhone = `${countryCode}${phone.replace(/\D/g, '')}`;
      const user = await authService.verifyPhoneOtp(fullPhone, otpCode);
      redirectAfterLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      await authService.sendMagicLink(email, nextPath || '/');
      setInfoMessage('Sign-in link sent. Open the email to continue.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setError(null);
    setInfoMessage(null);
    setNeedsConfirmEmail(false);
    setOtpSent(false);
    setOtpCode('');
  };

  return (
    <div className="flex-1 flex items-center justify-center min-h-[calc(100vh-8rem)] px-4 py-8 sm:py-12 pb-24 md:pb-12 bg-gradient-to-b from-rose-50/50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-slate-200/60 dark:shadow-black/40 p-6 sm:p-9 space-y-5 animate-in zoom-in-95">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <LivioLogo />
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight pt-2">
            {mode === 'phone'
              ? 'Sign in with Phone'
              : mode === 'magic'
              ? 'Email sign-in link'
              : 'Welcome back'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {mode === 'phone'
              ? 'We will send a one-time code via SMS.'
              : mode === 'magic'
              ? 'No password needed, get a link in your inbox.'
              : 'Sign in to access your wishlists, reviews, or host studio.'}
          </p>
        </div>

        {mode !== 'password' && (
          <button
            type="button"
            onClick={() => switchMode('password')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to email &amp; password
          </button>
        )}

        {mode === 'password' && (
          <>
            <GoogleAuthButton
              label="Continue with Google"
              nextPath={nextPath || '/'}
              onError={(msg) => setError(msg)}
            />
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">or</span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          </>
        )}

        {infoMessage && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-700 dark:text-emerald-300 font-semibold animate-fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 p-3.5 rounded-2xl space-y-2 text-xs text-rose-700 dark:text-rose-300 font-semibold animate-fade-in">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
            </div>
            {needsConfirmEmail && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                className="ml-6 text-[11px] font-bold text-primary-600 dark:text-primary-400 underline underline-offset-2 cursor-pointer"
              >
                Resend verification email
              </button>
            )}
          </div>
        )}

        {mode === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Email
              </label>
              <div className="relative">
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <Link href="/forgot-password" className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-sm shadow-lg shadow-primary-500/25 active:scale-[0.985] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="flex items-center justify-center gap-4 pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => switchMode('phone')}
                className="inline-flex items-center gap-1.5 hover:text-primary-600 dark:hover:text-primary-400 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                Phone OTP
              </button>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={() => switchMode('magic')}
                className="inline-flex items-center gap-1.5 hover:text-primary-600 dark:hover:text-primary-400 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Email link
              </button>
            </div>
          </form>
        )}

        {mode === 'phone' && (
          <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
            <div className="flex gap-2">
              <select
                aria-label="Country code"
                value={countryCode}
                disabled={otpSent}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-24 px-2.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm font-bold outline-none focus:border-primary-500"
              >
                <option value="+91">IN +91</option>
                <option value="+1">US +1</option>
                <option value="+44">UK +44</option>
                <option value="+971">AE +971</option>
              </select>
              <input
                type="tel"
                required
                disabled={otpSent}
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="9876543210"
                className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:border-primary-500 disabled:opacity-60"
              />
            </div>

            {otpSent && (
              <div className="space-y-2 animate-fade-in">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-center tracking-[0.35em] text-base font-black outline-none focus:border-primary-500"
                />
                <div className="flex justify-between text-[11px] font-bold">
                  <button type="button" onClick={() => { setOtpSent(false); setOtpCode(''); }} className="text-slate-500 cursor-pointer">
                    Change number
                  </button>
                  <button type="button" disabled={otpCooldown > 0 || loading} onClick={handleSendOtp} className="text-primary-600 disabled:opacity-50 cursor-pointer">
                    {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 text-white font-bold text-sm shadow-lg shadow-primary-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{otpSent ? 'Verify & Sign In' : 'Send OTP'}</span>
            </button>
          </form>
        )}

        {mode === 'magic' && (
          <form onSubmit={handleMagicLink} className="space-y-4">
            <div className="relative">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:border-primary-500"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 text-white font-bold text-sm shadow-lg shadow-primary-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Send Sign-In Link</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center space-y-2.5">
          <p className="text-xs text-slate-500">
            New to Livio?{' '}
            <Link
              href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : '/register'}
              className="font-bold text-primary-600 dark:text-primary-400 hover:underline"
            >
              Create an account
            </Link>
          </p>
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Encrypted session protected by Supabase Auth
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-primary-500" /></div>}>
      <LoginContent />
    </Suspense>
  );
}
