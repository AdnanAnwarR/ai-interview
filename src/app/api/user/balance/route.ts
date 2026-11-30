import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { interviewStore } from '@/lib/store/interviewStore';

const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (user?.email) {
      const dbUser = await db.user.findUnique({
        where: { email: user.email },
      });

      if (dbUser) {
        const now = new Date();
        const lastCredit = dbUser.lastFreeCreditAt ? new Date(dbUser.lastFreeCreditAt) : new Date(dbUser.createdAt);
        const isSubscribed = Boolean(
          dbUser.subscriptionUntil && new Date(dbUser.subscriptionUntil) > now
        );

        let credits = dbUser.credits ?? 1;
        let lastCreditDate = lastCredit;

        // Cek apakah sudah lewat 4 hari sejak kredit gratis terakhir
        if (!isSubscribed && now.getTime() - lastCredit.getTime() >= FOUR_DAYS_MS) {
          const updated = await db.user.update({
            where: { id: dbUser.id },
            data: {
              credits: credits < 1 ? 1 : credits + 1,
              lastFreeCreditAt: now,
            },
          });
          credits = updated.credits;
          lastCreditDate = updated.lastFreeCreditAt || now;
        }

        const nextFreeCreditAt = new Date(lastCreditDate.getTime() + FOUR_DAYS_MS);
        const msUntilNext = Math.max(0, nextFreeCreditAt.getTime() - now.getTime());
        const daysUntilNext = Math.ceil(msUntilNext / (24 * 60 * 60 * 1000));
        const hoursUntilNext = Math.ceil(msUntilNext / (60 * 60 * 1000));

        const proDaysRemaining =
          isSubscribed && dbUser.subscriptionUntil
            ? Math.max(
                0,
                Math.ceil((new Date(dbUser.subscriptionUntil).getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
              )
            : 0;

        return NextResponse.json({
          sessionsRemaining: credits,
          plan: isSubscribed ? 'pro' : 'free',
          subscriptionUntil: dbUser.subscriptionUntil,
          proDaysRemaining,
          lastFreeCreditAt: lastCreditDate,
          nextFreeCreditAt,
          daysUntilNext,
          hoursUntilNext,
          name: dbUser.name || '',
          email: dbUser.email,
          image: dbUser.image || null,
          role: dbUser.role,
        });
      }
    }
  } catch (err) {
    console.error('Error fetching balance from DB:', err);
  }

  const data = interviewStore.getUserDashboardData();
  return NextResponse.json(data);
}

