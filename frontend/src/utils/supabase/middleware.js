import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

function copyCookies(source, target) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  return target;
}

export const updateSession = async (request) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Create an unmodified response
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: do not run code between createServerClient and
  // supabase.auth.getUser() - it can cause hard-to-debug logout issues.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  // Customer account dashboard requires login
  if (pathname === '/account' || pathname.startsWith('/account/')) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
      return copyCookies(supabaseResponse, NextResponse.redirect(loginUrl));
    }
  }

  // Server-side authorization gate for /admin/* (Host & Admin Console).
  // Inquiries and reviews are also accessible to ROLE_OWNER, scoped strictly
  // to their own listings by Supabase RLS + UI queries.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
      return copyCookies(supabaseResponse, NextResponse.redirect(loginUrl));
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('auth_id', user.id)
      .maybeSingle();

    const role = profile?.role;
    const isStaff = role === 'ROLE_ADMIN' || role === 'ROLE_OWNER';

    if (!isStaff) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/account';
      redirectUrl.search = '';
      return copyCookies(supabaseResponse, NextResponse.redirect(redirectUrl));
    }
  }

  return supabaseResponse;
};
