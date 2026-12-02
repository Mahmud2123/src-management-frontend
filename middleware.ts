// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getApiBaseUrl } from './lib/api/config';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The browser stores the session cookie for page middleware and the API client
  // also sends a bearer token for backend authorization.
  const cookieToken = request.cookies.get('src_token')?.value;
  const headerAuth = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const headerToken = headerAuth ? headerAuth.replace(/^Bearer\s+/i, '') : null;

  // Normalize tokens: treat '', 'null', 'undefined' as absent
  const normalize = (t?: string | null) => {
    if (!t) return null;
    const v = t.toString().trim();
    if (!v) return null;
    if (v.toLowerCase() === 'null' || v.toLowerCase() === 'undefined') return null;
    return v;
  };

  const token = normalize(cookieToken) || normalize(headerToken);

  // Determine backend API base for server-to-server calls (middleware runs on server)
  const apiBase = getApiBaseUrl();

  // Fetch maintenance status (cache for short time by module-level variable)
  try {
    const statusRes = await fetch(`${apiBase}/settings/public`, { cache: 'no-store' });
    if (statusRes.ok) {
      const data = await statusRes.json();
      const maintenance = !!data?.maintenanceMode;
      if (!maintenance) {
        return NextResponse.next();
      }

      // During maintenance, only a valid authenticated SUPER_ADMIN may use
      // application routes. The backend verifies the live role and account state.
      if (token) {
        try {
          const verifyRes = await fetch(`${apiBase}/auth/verify-admin`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          if (verifyRes.ok) {
            const body = await verifyRes.json();
            if (body?.isAdmin === true) {
              if (pathname === '/maintenance') {
                return NextResponse.redirect(new URL('/dashboard', request.url));
              }
              return NextResponse.next();
            }
          }
          // Expired/invalid sessions should be able to reach login again.
          if (pathname === '/login' && verifyRes.status === 401) {
            return NextResponse.next();
          }
        } catch (e) {
          console.warn('verify-admin request failed', e);
        }
      }

      // Keep the maintenance screen reachable to everyone else, including
      // visitors who are not signed in. This also prevents login/dashboard loops.
      if (pathname === '/maintenance') return NextResponse.next();
      // Login is reachable only to establish the one permitted maintenance
      // session. The backend rejects every non-SUPER_ADMIN login while active.
      if (pathname === '/login' && !token) return NextResponse.next();
      return NextResponse.redirect(new URL('/maintenance', request.url));
    }
  } catch (err) {
    // If status check fails, allow traffic to avoid accidental lockout. Log via console for debug.
    console.warn('Failed to fetch maintenance status:', err);
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|css|js|json|woff|woff2|ttf|eot|otf|ico)).*)',
  ],
};


