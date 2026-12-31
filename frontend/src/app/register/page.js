"use client";

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  User,
  Phone,
  ArrowLeft,
  ArrowRight,
  ShieldAlert,
  Eye,
  EyeOff,
  Loader2,
  Search,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import authService, { getSafeNextPath } from '../../services/authService';
import LivioLogo from '../../components/Shared/LivioLogo';
import GoogleAuthButton from '../../components/Auth/GoogleAuthButton';

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const [method, setMethod] = useState('email'); // 'email' | 'phone'
  const [role, setRole] = useState('ROLE_USER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;

    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      await authService.register(name, email, password, phone, role);
      router.push(nextPath || (role === 'ROLE_OWNER' ? '/admin' : '/account'));
      router.refresh();
    } catch (err) {
      const msg = err?.message || 'Registration failed. Please try again.';
      if (err?.isConfirmationRequired || /check your email|confirm your account/i.test(msg)) {
        setInfoMessage(msg);
      } else {
        setError(msg);
        if (err?.isRateLimited || /rate limit|429|too many/i.test(msg)) {
          setCooldown(30);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSignup = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const fullPhone = `${countryCode}${phone.replace(/\D/g, '')}`;
      if (!otpSent) {
        await authService.sendPhoneOtp(fullPhone);
        setOtpSent(true);
        setCooldown(30);
        setInfoMessage(`OTP sent to ${fullPhone}.`);
      } else {
        const user = await authService.verifyPhoneOtp(fullPhone, otpCode);
        if (role === 'ROLE_OWNER' && user.role === 'ROLE_USER') {
          await authService.upgradeToOwner();
          router.push('/admin');
        } else {
          router.push(user.role === 'ROLE_ADMIN' || user.role === 'ROLE_OWNER' ? '/admin' : '/account');
        }
        router.refresh();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center min-h-[calc(100vh-8rem)] px-4 py-8 sm:py-12 pb-24 md:pb-12 bg-gradient-to-b from-rose-50/50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-slate-200/60 dark:shadow-black/40 p-6 sm:p-9 space-y-5 animate-in zoom-in-95">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <LivioLogo />
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight pt-2">
            {method === 'phone' ? 'Sign up with Phone' : 'Create your account'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Tell us how you plan to use Livio.
          </p>
        </div>

        {/* Clear Role Picker */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole('ROLE_USER')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.98] ${
                role === 'ROLE_USER'
                  ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/30 ring-2 ring-primary-500/20'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <Search className={`w-4 h-4 shrink-0 ${role === 'ROLE_USER' ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">Find a PG</div>
                <div className="text-[10px] text-slate-500">Seeker</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setRole('ROLE_OWNER')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.98] ${
                role === 'ROLE_OWNER'
                  ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/30 ring-2 ring-primary-500/20'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <Building2 className={`w-4 h-4 shrink-0 ${role === 'ROLE_OWNER' ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">List my PG</div>
                <div className="text-[10px] text-slate-500">Host / Owner</div>
              </div>
            </button>
          </div>
          {role === 'ROLE_OWNER' && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
              Host listings are reviewed by our team before going live.
            </p>
          )}
        </div>

        {method === 'phone' ? (
          <button
            type="button"
            onClick={() => { setMethod('email'); setError(null); setOtpSent(false); }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to email sign-up
          </button>
        ) : (
          <>
            <GoogleAuthButton
              label="Continue with Google"
              nextPath={role === 'ROLE_OWNER' ? '/account?becomeHost=1' : nextPath || '/account'}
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
            <div className="space-y-1">
              <p>{infoMessage}</p>
              {method === 'email' && (
                <Link href="/login" className="inline-block font-bold underline">
                  Go to Sign In
                </Link>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 font-semibold animate-fade-in">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {method === 'email' ? (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="relative">
              <input
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500"
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="relative">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="relative">
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Phone number (optional)"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min. 8 characters)"
                  className="w-full pl-11 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password && (
                <div className="flex items-center gap-2 mt-2">
                  <div className="grid grid-cols-4 gap-1 flex-1">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1 rounded-full transition-all ${
                          strength.score >= step ? strength.color : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{strength.label}</span>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms-and-conditions" className="font-bold underline hover:text-slate-900 dark:hover:text-white">
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link href="/privacy-policy" className="font-bold underline hover:text-slate-900 dark:hover:text-white">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || cooldown > 0}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-sm shadow-lg shadow-primary-500/25 active:scale-[0.985] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {loading
                  ? 'Creating account...'
                  : cooldown > 0
                  ? `Please wait ${cooldown}s...`
                  : 'Create Account'}
              </span>
              {!loading && cooldown === 0 && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="text-center pt-0.5">
              <button
                type="button"
                onClick={() => { setMethod('phone'); setError(null); }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary-600 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                Sign up with Phone OTP instead
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handlePhoneSignup} className="space-y-4">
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
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-center tracking-[0.35em] text-base font-black outline-none focus:border-primary-500"
                />
                <div className="flex justify-between text-[11px] font-bold">
                  <button type="button" onClick={() => { setOtpSent(false); setOtpCode(''); }} className="text-slate-500 cursor-pointer">
                    Change number
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={async () => {
                      setLoading(true);
                      setError(null);
                      try {
                        const fullPhone = `${countryCode}${phone.replace(/\D/g, '')}`;
                        await authService.sendPhoneOtp(fullPhone);
                        setCooldown(30);
                        setInfoMessage(`OTP resent to ${fullPhone}.`);
                      } catch (err) {
                        setError(err.message);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="text-primary-600 disabled:opacity-50 cursor-pointer"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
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
              <span>{otpSent ? 'Verify & Continue' : 'Send OTP'}</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs text-slate-500">
            Already have an account?{' '}
            <Link
              href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
              className="font-bold text-primary-600 dark:text-primary-400 hover:underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-primary-500" /></div>}>
      <RegisterContent />
    </Suspense>
  );
}
