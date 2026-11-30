import { getServerSession, type DefaultSession, type NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from '@/lib/db';

declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string;
      role?: string;
      credits?: number;
      subscriptionUntil?: Date | null;
    } & DefaultSession['user'];
  }
}

const isGoogleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  !process.env.GOOGLE_CLIENT_ID.includes('dummy') &&
  process.env.GOOGLE_CLIENT_ID.trim().length > 0
);

export const authOptions: NextAuthOptions = {
  providers: [
    ...(isGoogleConfigured
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
          }),
        ]
      : []),
    CredentialsProvider({
      id: 'credentials',
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        name: { label: 'Nama', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        try {
          const email = credentials.email.trim().toLowerCase();
          const password = credentials.password;

          const user = await db.user.findUnique({
            where: { email },
          });

          // Tolak login jika akun belum terdaftar di database (wajib registrasi dulu)
          if (!user) {
            return null;
          }

          // Tolak jika akun tidak memiliki password (misal daftar lewat Google)
          if (!user.password) {
            return null;
          }

          // Bandingkan password — coba exact match dulu, lalu trimmed match untuk toleransi
          const isMatch = user.password === password || user.password === password.trim();
          if (!isMatch) {
            return null;
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
            role: user.role,
          };
        } catch (err) {
          console.error('Credentials auth error:', err);
          return null;
        }
      },
    }),
  ],
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email) return false;
      // Jika login menggunakan credentials, akun sudah divalidasi dan dibuat
      if (account?.provider === 'credentials') {
        return true;
      }
      try {
        const normalizedEmail = user.email.trim().toLowerCase();
        const existingUser = await db.user.findUnique({
          where: { email: normalizedEmail },
        });

        if (!existingUser) {
          await db.user.create({
            data: {
              email: normalizedEmail,
              name: user.name,
              image: user.image,
              credits: 1, // Sesi gratis awal = 1 per akun
              lastFreeCreditAt: new Date(),
            },
          });
        } else {
          await db.user.update({
            where: { email: normalizedEmail },
            data: {
              name: existingUser.name || user.name,
              image: existingUser.image || user.image,
            },
          });
        }
        return true;
      } catch (err) {
        console.error('Error during signIn user sync:', err);
        return true; // allow signin even if DB is temporarily offline
      }
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;

        // Populate latest user credits & subscription
        try {
          if (session.user.email) {
            const dbUser = await db.user.findUnique({
              where: { email: session.user.email },
            });
            if (dbUser) {
              session.user.id = dbUser.id;
              session.user.role = dbUser.role;
              session.user.credits = dbUser.credits;
              session.user.subscriptionUntil = dbUser.subscriptionUntil;
            }
          }
        } catch {
          // ignore error
        }
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = (user as { role?: string }).role || 'USER';
      } else if (token.email && !token.role) {
        try {
          const dbUser = await db.user.findUnique({
            where: { email: token.email },
            select: { role: true },
          });
          token.role = dbUser?.role || 'USER';
        } catch {
          token.role = 'USER';
        }
      }
      return token;
    },
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || 'wawancarain-secret-key-32-chars-minimum-length',
};

/**
 * Mengambil data pengguna yang terautentikasi dan terverifikasi di database.
 * Jika pengguna belum ada di sesi Google tapi aplikasi dalam mode development,
 * fallback ke akun pengujian lokal terisolasi agar developer dapat mengetes langsung.
 */
export async function getCurrentUser() {
  const session = await getServerSession(authOptions);

  if (session?.user?.email) {
    let user = await db.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      user = await db.user.create({
        data: {
          email: session.user.email,
          name: session.user.name || 'Pengguna Wawancarain',
          image: session.user.image,
          credits: 1,
          lastFreeCreditAt: new Date(),
        },
      });
    }

    return user;
  }

  return null;
}
