import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/wawancarain?schema=public';

  // Deteksi otomatis koneksi Neon Serverless atau cloud PostgreSQL dengan SSL
  const isNeonOrCloud =
    connectionString.includes('neon.tech') ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('pooler.supabase.com');

  const pool = new Pool({
    connectionString,
    ssl: isNeonOrCloud ? { rejectUnauthorized: false } : undefined,
    max: isNeonOrCloud ? 10 : 20, // Optimasi connection pool untuk serverless
    idleTimeoutMillis: 30000,
    // Neon free tier bisa "bangun" dari idle lebih dari 5 detik.
    connectionTimeoutMillis: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  // Jangan biarkan koneksi idle yang diputus Neon membuat proses crash.
  pool.on('error', (err) => {
    console.error('[db] Unexpected idle client error:', err.message);
  });

  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
