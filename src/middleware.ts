import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const rateLimitStore = new Map<string, RateLimitEntry>();

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-site",
} as const;

const DEV_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: ws: wss:",
  "worker-src 'self' blob:",
].join('; ');

const PROD_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // Next.js App Router injects inline scripts for hydration and RSC streaming;
  // 'unsafe-inline' is required. To use hashes/nonces instead you would need to
  // generate a nonce per-request and thread it through every <Script> tag.
  "script-src 'self' 'unsafe-inline'",
  // Google Fonts and any inline styles (Sentry, Next.js) need unsafe-inline
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  // Google Fonts static assets
  "font-src 'self' data: https://fonts.gstatic.com",
  // wss: for WebSockets (Sentry, real-time features); https: covers all HTTPS APIs
  "connect-src 'self' https: wss:",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join('; ');

const RATE_LIMIT_RULES = [
  { prefix: '/api/ai-tutor', limit: 60, windowMs: 60_000 },
  { prefix: '/api/billing/lenco', limit: 25, windowMs: 60_000 },
  { prefix: '/api/session', limit: 30, windowMs: 60_000 },
  { prefix: '/api/tts', limit: 20, windowMs: 60_000 },
  { prefix: '/api/speaking/evaluate', limit: 40, windowMs: 60_000 },
  { prefix: '/api/writing/evaluate', limit: 40, windowMs: 60_000 },
  { prefix: '/login', limit: 80, windowMs: 60_000 },
  { prefix: '/register', limit: 40, windowMs: 60_000 },
] as const;

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function addSecurityHeaders(response: NextResponse, request: NextRequest) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }

  response.headers.set('Content-Security-Policy', process.env.NODE_ENV === 'production' ? PROD_CSP : DEV_CSP);

  if (request.nextUrl.protocol === 'https:' || process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  return response;
}

function sameOrigin(origin: string, request: NextRequest) {
  try {
    const parsed = new URL(origin);
    return parsed.origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

function isAllowedOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (origin) {
    if (sameOrigin(origin, request)) return true;
    return allowedOrigins.includes(origin);
  }

  if (referer) {
    try {
      const parsedReferer = new URL(referer);
      if (parsedReferer.origin === request.nextUrl.origin) return true;
      return allowedOrigins.includes(parsedReferer.origin);
    } catch {
      return false;
    }
  }

  // Non-browser requests may omit origin/referer (CLI/webhooks). Allow those.
  return true;
}

function getClientIp(request: NextRequest) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0]?.trim() || 'unknown';
  }

  return request.headers.get('x-real-ip') || 'unknown';
}

function rateLimitKey(prefix: string, ip: string) {
  return `${prefix}:${ip}`;
}

function checkRateLimit(request: NextRequest, path: string) {
  const rule = RATE_LIMIT_RULES.find((candidate) => path.startsWith(candidate.prefix));
  if (!rule) return { limited: false as const };

  const now = Date.now();
  const ip = getClientIp(request);
  const key = rateLimitKey(rule.prefix, ip);
  const existing = rateLimitStore.get(key);

  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { limited: false as const };
  }

  if (existing.count >= rule.limit) {
    const retryAfterSec = Math.max(Math.ceil((existing.resetAt - now) / 1000), 1);
    return { limited: true as const, retryAfterSec };
  }

  existing.count += 1;
  rateLimitStore.set(key, existing);
  return { limited: false as const };
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isApiRoute = path.startsWith('/api/');
  const isMutatingRequest = MUTATING_METHODS.has(request.method.toUpperCase());

  // Lightweight abuse protection on sensitive routes.
  const rateLimitResult = checkRateLimit(request, path);
  if (rateLimitResult.limited) {
    const message = { error: 'Too many requests. Please retry shortly.' };
    const response = isApiRoute
      ? NextResponse.json(message, { status: 429 })
      : new NextResponse(message.error, { status: 429 });

    response.headers.set('Retry-After', String(rateLimitResult.retryAfterSec));
    return addSecurityHeaders(response, request);
  }

  // CSRF-style protection for state-changing API requests.
  if (isApiRoute && isMutatingRequest && !isAllowedOrigin(request)) {
    const response = NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    return addSecurityHeaders(response, request);
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Prevent runtime error if env vars are missing.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.warn('Supabase credentials missing in middleware. Skipping auth check.');
    return addSecurityHeaders(response, request);
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const protectedRoutes = ['/dashboard', '/ai-tutor', '/speaking', '/writing', '/feedback', '/onboarding', '/admin'];
  const isProtectedRoute = protectedRoutes.some((route) => path.startsWith(route));

  if (isProtectedRoute && !user) {
    return addSecurityHeaders(NextResponse.redirect(new URL('/login', request.url)), request);
  }

  if (path.startsWith('/admin')) {
    if (process.env.NEXT_PUBLIC_ENABLE_ADMIN === 'false') {
      return addSecurityHeaders(NextResponse.redirect(new URL('/dashboard', request.url)), request);
    }

    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user?.id ?? '').maybeSingle();
    const role = (profile as { role?: string } | null)?.role ?? 'user';
    if (role !== 'admin') {
      return addSecurityHeaders(NextResponse.redirect(new URL('/403', request.url)), request);
    }
  }

  if ((path === '/login' || path === '/register') && user) {
    return addSecurityHeaders(NextResponse.redirect(new URL('/dashboard', request.url)), request);
  }

  return addSecurityHeaders(response, request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|monitoring|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};


