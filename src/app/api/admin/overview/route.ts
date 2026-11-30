import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Akses ditolak. Khusus Superuser / Admin.' },
        { status: 403 }
      );
    }

    const now = new Date();

    const [
      totalUsers,
      proUsers,
      totalSessions,
      finishedSessions,
      paidOrdersAgg,
      aiUsageAgg,
      users,
      orders,
      sessions,
      aiLogs,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { subscriptionUntil: { gt: now } } }),
      db.interviewSession.count(),
      db.interviewSession.count({ where: { status: 'FINISHED' } }),
      db.order.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.aiUsageLog.aggregate({
        _sum: { totalTokens: true, promptTokens: true, outputTokens: true },
        _count: { id: true },
      }),
      db.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          credits: true,
          subscriptionUntil: true,
          createdAt: true,
          _count: { select: { interviewSessions: true } },
        },
      }),
      db.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: { select: { name: true, email: true } },
        },
      }),
      db.interviewSession.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          user: { select: { name: true, email: true } },
          evaluation: { select: { overallScore: true } },
        },
      }),
      db.aiUsageLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        proUsers,
        totalSessions,
        finishedSessions,
        totalRevenue: paidOrdersAgg._sum.amount || 0,
        paidOrdersCount: paidOrdersAgg._count.id || 0,
        totalAiRequests: aiUsageAgg._count.id || 0,
        totalAiTokens: aiUsageAgg._sum.totalTokens || 0,
        promptTokens: aiUsageAgg._sum.promptTokens || 0,
        outputTokens: aiUsageAgg._sum.outputTokens || 0,
      },
      systemHealth: {
        database: true,
        geminiConfigured: Boolean(
          process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('placeholder')
        ),
        midtransConfigured: Boolean(
          process.env.MIDTRANS_SERVER_KEY && !process.env.MIDTRANS_SERVER_KEY.includes('placeholder')
        ),
        googleOAuthConfigured: Boolean(
          process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ),
      },
      users,
      orders,
      sessions,
      aiLogs,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memuat data admin.' },
      { status: 500 }
    );
  }
}
