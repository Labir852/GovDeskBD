import { NextRequest, NextResponse } from "next/server";

async function isValidSession(token: string | undefined, secret: string): Promise<boolean> {
  if (!token) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [header, payload, signature] = parts;

  try {
    const encodedKey = new TextEncoder().encode(secret);
    const key = await crypto.subtle.importKey(
      'raw',
      encodedKey,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const signatureBytes = Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      new TextEncoder().encode(`${header}.${payload}`),
    );

    if (!isValid) return false;

    const paddedPayload = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(
      payload.length + ((4 - (payload.length % 4)) % 4),
      '=',
    );
    const decodedPayload = JSON.parse(Buffer.from(paddedPayload, 'base64').toString('utf8')) as {
      exp?: number;
    };

    return typeof decodedPayload.exp === 'number' && decodedPayload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export default async function proxy(req: NextRequest) {
  const { nextUrl } = req;
  const COOKIE_NAME = 'govdesk_jwt';
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const isLoggedIn = secret ? await isValidSession(token, secret) : false;

  const isProtectedRoute = nextUrl.pathname.startsWith('/admin') || nextUrl.pathname.startsWith('/dashboard');
  const isAuthRoute = nextUrl.pathname.startsWith('/login');

  if (isProtectedRoute && !isLoggedIn) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', nextUrl.pathname);
    const response = NextResponse.redirect(loginUrl);
    if (token) response.cookies.delete(COOKIE_NAME);
    return response;
  }

  if (isAuthRoute && isLoggedIn) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  if (isAuthRoute && token && !isLoggedIn) {
    const response = NextResponse.next();
    response.cookies.delete(COOKIE_NAME);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/login',
  ],
};
