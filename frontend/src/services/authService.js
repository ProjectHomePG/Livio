import { supabase } from '../lib/supabase';

const USER_KEY = 'user';
const LEGACY_TOKEN_KEY = 'token';

function isSafeHttpsUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSafeNextPath(nextParam) {
  if (!nextParam || typeof nextParam !== 'string') return '';
  if (!nextParam.startsWith('/') || nextParam.startsWith('//')) return '';
  return nextParam;
}

async function fetchProfile(authId, attempts = 4) {
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, email, phone, role, bio, city, profile_picture, created_at')
      .eq('auth_id', authId)
      .maybeSingle();
    if (error) {
      lastError = error;
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      throw new Error(
        error.code === 'PGRST205'
          ? 'Database profiles table is not ready yet. Please apply Supabase migrations.'
          : 'Unable to load account profile. Please try again.'
      );
    }
    if (data) return data;
    if (i < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  if (lastError) {
    throw new Error('Unable to load account profile. Please try again.');
  }
  throw new Error('Profile setup is still completing. Please sign in again in a moment.');
}

function storeSession(user) {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    if (user) {
      const safeCache = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        bio: user.bio,
        city: user.city,
        profile_picture: user.profile_picture,
        created_at: user.created_at,
      };
      localStorage.setItem(USER_KEY, JSON.stringify(safeCache));
    }
    window.dispatchEvent(new Event('livio-auth-changed'));
  }
}

function clearSession() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    window.dispatchEvent(new Event('livio-auth-changed'));
  }
}

export const authService = {
  login: async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        const err = new Error('Please verify your email address from your inbox before signing in.');
        err.needsEmailConfirmation = true;
        throw err;
      }
      if (/invalid login credentials/i.test(error.message)) {
        throw new Error('Incorrect email or password. Please try again.');
      }
      throw new Error('Login failed. Please check your credentials and try again.');
    }
    const profile = await fetchProfile(data.user.id);
    storeSession(profile);
    return profile;
  },

  loginWithOAuth: async (provider = 'google', nextPath = '/') => {
    const safeNext = getSafeNextPath(nextPath) || '/';
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
    const options = { redirectTo };
    if (provider === 'google') {
      options.queryParams = { prompt: 'select_account' };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options,
    });
    if (error) {
      const msg = error.message || '';
      if (/not enabled|unsupported provider/i.test(msg)) {
        throw new Error(
          'Google sign-in is not enabled yet on this Supabase project. Enable it in Supabase Dashboard under Authentication, Providers, Google.'
        );
      }
      throw new Error('Unable to start social sign-in. Please try again or use email.');
    }
  },

  sendPhoneOtp: async (phoneE164) => {
    const clean = String(phoneE164 || '').replace(/[^0-9+]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(clean)) {
      throw new Error('Enter a valid phone number with country code (e.g. +919876543210).');
    }
    const { error } = await supabase.auth.signInWithOtp({ phone: clean });
    if (error) {
      const msg = error.message || '';
      if (/rate limit|429|too many/i.test(msg)) {
        throw new Error('Too many OTP requests. Please wait a minute before trying again.');
      }
      if (/disabled|not enabled|sms|twilio|provider/i.test(msg)) {
        throw new Error(
          'Phone OTP is not configured yet on this Supabase project. Enable Phone + SMS provider in Supabase Dashboard under Authentication, Providers, Phone.'
        );
      }
      throw new Error('Could not send OTP right now. Please try email sign-in or try again shortly.');
    }
    return { sent: true, phone: clean };
  },

  verifyPhoneOtp: async (phoneE164, token) => {
    const clean = String(phoneE164 || '').replace(/[^0-9+]/g, '');
    const code = String(token || '').replace(/\D/g, '');
    if (code.length < 4 || code.length > 8) {
      throw new Error('Enter the verification code sent to your phone.');
    }
    const { data, error } = await supabase.auth.verifyOtp({
      phone: clean,
      token: code,
      type: 'sms',
    });
    if (error || !data?.user) {
      throw new Error('Invalid or expired OTP code. Please try again.');
    }
    const profile = await fetchProfile(data.user.id);
    storeSession(profile);
    return profile;
  },

  sendMagicLink: async (email, nextPath = '/') => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    const safeNext = getSafeNextPath(nextPath) || '/';
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      if (/rate limit|429|too many/i.test(error.message)) {
        throw new Error('Email limit reached. Please wait a few minutes before retrying.');
      }
      throw new Error('Could not send sign-in link right now. Please try again.');
    }
    return { sent: true };
  },

  requestPasswordReset: async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      if (/rate limit|429|too many/i.test(error.message)) {
        throw new Error('Too many requests. Please wait a few minutes before trying again.');
      }
      throw new Error('Unable to send reset instructions right now.');
    }
    return { sent: true };
  },

  updatePassword: async (newPassword) => {
    if (!newPassword || newPassword.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    if (newPassword.length > 128) {
      throw new Error('Password must be 128 characters or fewer.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error('Could not update password. Your reset link may have expired.');
    }
    return { updated: true };
  },

  resendConfirmation: async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address first.');
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
      },
    });
    if (error) {
      throw new Error('Could not resend verification email. Please wait a moment and try again.');
    }
    return { sent: true };
  },

  upgradeToOwner: async () => {
    const {
      data: { user: authUser },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !authUser) throw new Error('Please sign in first.');

    const { error } = await supabase.rpc('upgrade_to_owner');
    if (error) {
      const msg = error.message || '';
      if (/upgrade_to_owner|function|not found/i.test(msg) || error.code === 'PGRST202') {
        throw new Error(
          'Host self-upgrade is not enabled on the database yet. Please apply supabase/migrations/0003_multi_auth.sql.'
        );
      }
      throw new Error('Unable to enable Host account right now. Please try again.');
    }
    const profile = await fetchProfile(authUser.id, 1);
    storeSession(profile);
    return profile;
  },

  register: async (name, email, password, phone, role = 'ROLE_USER') => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const safeRole = role === 'ROLE_OWNER' ? 'ROLE_OWNER' : 'ROLE_USER';

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cleanName,
        email: cleanEmail,
        password,
        phone,
        role: safeRole,
      }),
    });

    const payload = await res.json().catch(() => ({}));

    if (!res.ok) {
      const err = new Error(payload?.error || 'Registration failed. Please try again.');
      if (res.status === 429) err.isRateLimited = true;
      throw err;
    }

    if (payload?.authenticated) {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData?.user) {
        throw new Error('Account created! Please sign in to continue.');
      }
      const profile = await fetchProfile(userData.user.id);
      storeSession(profile);
      return profile;
    }

    const infoErr = new Error(
      payload?.message ||
        'If this email is eligible, please check your email to confirm your account, then sign in.'
    );
    infoErr.isConfirmationRequired = true;
    throw infoErr;
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Sign out failed:', err.message);
    }
    clearSession();
    return true;
  },

  getCurrentUser: () => {
    if (typeof window !== 'undefined') {
      try {
        const user = localStorage.getItem(USER_KEY);
        return user ? JSON.parse(user) : null;
      } catch {
        return null;
      }
    }
    return null;
  },

  getSessionUser: async () => {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) {
        clearSession();
        return null;
      }
      const profile = await fetchProfile(user.id, 1);
      storeSession(profile);
      return profile;
    } catch {
      return null;
    }
  },

  onAuthStateChange: (callback) => {
    return supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        try {
          const {
            data: { user },
            error,
          } = await supabase.auth.getUser();
          if (error || !user) {
            clearSession();
            callback(null);
            return;
          }
          const profile = await fetchProfile(user.id, 1);
          storeSession(profile);
          callback(profile);
        } catch {
          callback(null);
        }
      } else {
        clearSession();
        callback(null);
      }
    });
  },

  updateProfile: async (profileUpdates) => {
    const {
      data: { user: authUser },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !authUser) throw new Error('Not authenticated');

    const user = await fetchProfile(authUser.id, 1);
    const nextPic = profileUpdates.profilePicture ?? user.profile_picture;
    if (nextPic && !isSafeHttpsUrl(nextPic)) {
      throw new Error('Profile picture URL must use https://');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        name: String(profileUpdates.name ?? user.name).trim().slice(0, 100),
        phone: String(profileUpdates.phone ?? user.phone ?? '').trim().slice(0, 20) || null,
        bio: String(profileUpdates.bio ?? user.bio ?? '').trim().slice(0, 1000) || null,
        city: String(profileUpdates.city ?? user.city ?? '').trim().slice(0, 100) || null,
        profile_picture: nextPic || null,
        updated_at: new Date().toISOString(),
      })
      .eq('auth_id', authUser.id)
      .select('id, name, email, phone, role, bio, city, profile_picture, created_at')
      .single();

    if (error) throw new Error('Failed to update profile.');
    storeSession(data);
    return data;
  },

  isAuthenticated: () => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(USER_KEY) !== null;
    }
    return false;
  },
};

export default authService;
