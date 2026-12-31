import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

function getSafeNextPath(nextParam) {
  if (!nextParam || typeof nextParam !== 'string') return '/';
  if (!nextParam.startsWith('/') || nextParam.startsWith('//')) return '/';
  return nextParam;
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

function mapAuthErrorCode(errorCode, errorDesc = '') {
  const text = `${errorCode || ''} ${errorDesc || ''}`.toLowerCase();
  if (text.includes('access_denied')) return 'oauth_cancelled';
  if (text.includes('provider') && text.includes('not enabled')) return 'provider_disabled';
  if (text.includes('expired')) return 'link_expired';
  if (text.includes('redirect')) return 'redirect_mismatch';
  return 'auth_callback_failed';
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const origin = getRequestOrigin(request);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = getSafeNextPath(searchParams.get('next'));
  const oauthError = searchParams.get('error');
  const oauthErrorDesc = searchParams.get('error_description');

  if (oauthError) {
    const mapped = mapAuthErrorCode(oauthError, oauthErrorDesc);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped)}`);
  }

  const supabase = await createClient();
  let authUser = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data?.user) {
      authUser = data.user;
    } else if (error) {
      const mapped = mapAuthErrorCode(error.code, error.message);
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped)}`);
    }
  } else if (tokenHash && type) {
    const allowedTypes = new Set(['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']);
    if (allowedTypes.has(type)) {
      const { data, error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error && data?.user) {
        authUser = data.user;
      } else if (error) {
        const mapped = mapAuthErrorCode(error.code, error.message);
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped)}`);
      }
    }
  }

  if (authUser) {
    if (type === 'recovery') {
      return NextResponse.redirect(`${origin}/reset-password`);
    }

    // Redirect admins/owners to /admin when no explicit next path was requested
    if (next === '/') {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('auth_id', authUser.id)
        .maybeSingle();

      if (profile?.role === 'ROLE_ADMIN' || profile?.role === 'ROLE_OWNER') {
        return NextResponse.redirect(`${origin}/admin`);
      }
    }
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
