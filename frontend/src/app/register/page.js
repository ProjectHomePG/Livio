"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Mail,
  Lock,
  User,
  Phone,
  ArrowRight,
  ShieldAlert,
  Eye,
  EyeOff,
  Loader2,
  Search,
  Building2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import authService from '../../services/authService';
import LivioLogo from '../../components/Shared/LivioLogo';

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

/**
 * RegisterPage component.
 * Allows new seekers or PG owners to create an account on Livio PG Near Me.
 */
export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('ROLE_USER');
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

  const formatPhoneNumber = (val) => {
    const cleaned = val.replace(/\D/g, '');
    return cleaned.slice(0, 10);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      await authService.register(name, email, password, phone, role);
      if (role === 'ROLE_OWNER') {
        router.push('/admin');
      } else {
        router.push('/');
      }
      router.refresh();
    } catch (err) {
      const msg = err?.message || 'Registration failed. Please try again.';
      if (/check your email to confirm/i.test(msg)) {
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

  return (
    <div className="flex-1 flex items-center justify-center min-h-[calc(100vh-9rem)] px-4 sm:px-6 py-8 sm:py-12 bg-gradient-to-b from-rose-50/50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-[2rem] overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-200/60 dark:shadow-black/40 animate-in zoom-in-95">
        {/* Left Showcase Panel */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950 text-white relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-primary-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-rose-500/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-rose-200">
              <Sparkles className="w-3.5 h-3.5 text-primary-400" />
              Join Livio PG Near Me
            </span>
            <h1 className="text-3xl font-black leading-tight tracking-tight">
              Find your next room or reach thousands of seekers.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Create your free account in seconds—pick whether you&apos;re searching for a PG stay or listing properties as a host.
            </p>
          </div>

          <div className="relative z-10 space-y-3 pt-8 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Zero brokerage fees on every enquiry</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>14+ Indian cities with verified locality guides</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Dedicated dashboard for PG hosts &amp; owners</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 md:p-12 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-5">
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left space-y-2">
              <LivioLogo />
              <div className="pt-1">
                <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Create your account
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose your role and get started in under a minute.
                </p>
              </div>
            </div>

            {infoMessage && (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 p-4 rounded-2xl flex items-start gap-3 text-xs text-emerald-700 dark:text-emerald-300 font-semibold animate-fade-in">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-500 mt-0.5" />
                <div className="space-y-1">
                  <p>{infoMessage}</p>
                  <Link href="/login" className="inline-block font-bold underline">
                    Go to Sign In &rarr;
                  </Link>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 p-4 rounded-2xl flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300 font-semibold animate-fade-in">
                <ShieldAlert className="w-5 h-5 flex-shrink-0 text-rose-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Role Toggle Selector */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('ROLE_USER')}
                className={`p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex items-start gap-2.5 ${
                  role === 'ROLE_USER'
                    ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/30 ring-2 ring-primary-500/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <Search className={`w-4 h-4 mt-0.5 flex-shrink-0 ${role === 'ROLE_USER' ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Seeking PG Stay
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Save &amp; review stays
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole('ROLE_OWNER')}
                className={`p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex items-start gap-2.5 ${
                  role === 'ROLE_OWNER'
                    ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/30 ring-2 ring-primary-500/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <Building2 className={`w-4 h-4 mt-0.5 flex-shrink-0 ${role === 'ROLE_OWNER' ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    PG Host / Owner
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    List &amp; manage PGs
                  </div>
                </div>
              </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label
                  htmlFor="register-name"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative group">
                  <input
                    id="register-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 text-sm focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all font-medium"
                  />
                  <User className="w-4 h-4 text-slate-400 group-focus-within:text-primary-500 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="register-email"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative group">
                    <input
                      id="register-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 text-sm focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all font-medium"
                    />
                    <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-primary-500 transition-colors absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-phone"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                  >
                    Phone Number
                  </label>
                  <div className="relative group">
                    <input
                      id="register-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
                      placeholder="9876543210"
                      className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 text-sm focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all font-medium"
                    />
                    <Phone className="w-4 h-4 text-slate-400 group-focus-within:text-primary-500 transition-colors absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="register-password"
                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider"
                  >
                    Password
                  </label>
                  {password && (
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {strength.label}
                    </span>
                  )}
                </div>
                <div className="relative group">
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-11 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 text-sm focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-primary-500/15 focus:border-primary-500 transition-all font-medium"
                  />
                  <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-primary-500 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password && (
                  <div className="grid grid-cols-4 gap-1.5 mt-2">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1 rounded-full transition-all duration-300 ${
                          strength.score >= step ? strength.color : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || cooldown > 0}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary-600 to-rose-500 hover:from-primary-700 hover:to-rose-600 text-white font-bold text-sm shadow-lg shadow-primary-500/25 hover:shadow-primary-500/35 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : cooldown > 0 ? (
                  <span>Please wait {cooldown}s...</span>
                ) : (
                  <>
                    <span>Create Livio Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Already have an account?{' '}
                <Link href="/login" className="font-bold text-primary-600 dark:text-primary-400 hover:underline">
                  Sign In
                </Link>
              </span>
              <Link href="/search" className="font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                Browse stays &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
