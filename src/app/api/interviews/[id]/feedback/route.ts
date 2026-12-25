import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().max(40)).max(6).optional().default([]),
  comment: z.string().trim().max(500).optional().default(''),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = feedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Rating wajib diisi (1–5 bintang).' },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const dbSession = await db.interviewSession.findUnique({
      where: { id },
      include: { evaluation: true },
    });

    if (!dbSession || !dbSession.evaluation) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Evaluasi sesi wawancara tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (user && dbSession.userId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Akses ditolak.' },
        { status: 403 }
      );
    }

    const existingJson =
      dbSession.evaluation.json &&
      typeof dbSession.evaluation.json === 'object' &&
      !Array.isArray(dbSession.evaluation.json)
        ? (dbSession.evaluation.json as Record<string, unknown>)
        : {};

    const userFeedback = {
      rating: parsed.data.rating,
      tags: parsed.data.tags,
      comment: parsed.data.comment,
      submittedAt: new Date().toISOString(),
    };

    await db.evaluation.update({
      where: { sessionId: dbSession.id },
      data: {
        json: {
          ...existingJson,
          userFeedback,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({
      success: true,
      userFeedback,
      message: 'Terima kasih! Feedback Anda sudah tersimpan.',
    });
  } catch (error) {
    console.error('Error saving session feedback:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal menyimpan feedback.' },
      { status: 500 }
    );
  }
}
