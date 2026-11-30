import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const isAuth = !!token;
    const isAdmin = token?.role === 'ADMIN';
    const { pathname } = req.nextUrl;

    // 1. Jika pengguna SUDAH LOGIN dan mencoba membuka landing page ('/'), login, atau register:
    // Alihkan Admin ke '/admin', dan pengguna biasa ke '/dashboard'
    if (isAuth && (pathname === '/' || pathname === '/login' || pathname === '/register')) {
      return NextResponse.redirect(new URL(isAdmin ? '/admin' : '/dashboard', req.url));
    }

    // 2. Proteksi ketat rute /admin hanya untuk Superuser (ADMIN)
    if (pathname.startsWith('/admin') && !isAdmin) {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const { pathname } = req.nextUrl;
        // Halaman publik yang dapat diakses oleh pengunjung yang BELUM login
        if (
          pathname === '/' ||
          pathname === '/login' ||
          pathname === '/register' ||
          pathname === '/forgot-password' ||
          pathname === '/reset-password'
        ) {
          return true;
        }
        // Seluruh rute lain (/admin/*, /interview/*, /profile/*, /dashboard/*, /pricing/*) WAJIB LOGIN
        return !!token;
      },
    },
    pages: {
      signIn: '/login',
    },
  }
);

export const config = {
  matcher: [
    '/',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/admin/:path*',
    '/dashboard/:path*',
    '/interview/:path*',
    '/pricing/:path*',
    '/profile/:path*',
  ],
};
