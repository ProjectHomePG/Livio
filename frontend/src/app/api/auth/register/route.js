import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

// Best-effort in-memory rate limit (use Redis/KV for multi-instance deployments).
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const rateBuckets = new Map();

function getClientKey(request) {
  const fwd = request.headers.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
  return ip;
}

function isRateLimited(key) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

function getRequestOrigin(request) {
  const url = new URL(request.url);
  const forwardedHost = (request.headers.get('x-forwarded-host') || '').split(',')[0].trim();
  const forwardedProto = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
  if (forwardedHost && !forwardedHost.includes('localhost')) {
    return `${forwardedProto || 'https'}://${forwardedHost}`;
  }
  return url.origin;
}

function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = (request.headers.get('x-forwarded-host') || '').split(',')[0].trim();
    const reqHost = forwardedHost || request.headers.get('host');
    return !reqHost || originHost === reqHost;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (isRateLimited(getClientKey(request))) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const phone = String(body?.phone || '').replace(/\D/g, '').slice(0, 15);
    const safeRole = body?.role === 'ROLE_OWNER' ? 'ROLE_OWNER' : 'ROLE_USER';

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json(
        { error: 'Please enter a valid full name (2–100 characters).' },
        { status: 400 }
      );
    }
    if (email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.` },
        { status: 400 }
      );
    }

    const origin = getRequestOrigin(request);
    const nextAfterConfirm = safeRole === 'ROLE_OWNER' ? '/admin' : '/account';
    const userData = { name, role: safeRole };
    if (phone) userData.phone = phone;

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: userData,
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextAfterConfirm)}`,
      },
    });

    if (error) {
      if (/rate limit|429|too many/i.test(error.message)) {
        return NextResponse.json(
          { error: 'Signup limit reached. Please wait a few minutes before retrying.' },
          { status: 429 }
        );
      }
      // Avoid leaking whether an account exists or internal auth errors.
      if (/already (registered|exists)|duplicate/i.test(error.message)) {
        return NextResponse.json(
          {
            created: false,
            authenticated: false,
            message:
              'If this email is eligible, please check your inbox to confirm your account or sign in.',
          },
          { status: 202 }
        );
      }
      return NextResponse.json(
        { error: 'Unable to create account right now. Please try again.' },
        { status: 400 }
      );
    }

    if (data?.session) {
      return NextResponse.json(
        { created: true, authenticated: true },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        created: true,
        authenticated: false,
        message:
          'If this email is eligible, please check your inbox to confirm your account before signing in.',
      },
      { status: 202 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Invalid registration request.' },
      { status: 400 }
    );
  }
}
