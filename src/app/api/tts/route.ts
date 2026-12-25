import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/ratelimit';
import {
  ALLOWED_GEMINI_VOICES,
  synthesizeIndonesianSpeech,
} from '@/lib/audio/geminiTts';

export const maxDuration = 30;

const ttsRequestSchema = z.object({
  text: z.string().trim().min(1, 'Teks wajib diisi').max(1200, 'Teks maksimal 1200 karakter'),
  style: z.enum(['ramah', 'tegas', 'stress']).optional().default('ramah'),
  voiceName: z.enum(ALLOWED_GEMINI_VOICES).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const rl = await checkRateLimit(`tts:ip:${ip}`, 30, 60);
    if (!rl.success) {
      return NextResponse.json(
        { error: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan suara.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = ttsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { wavBuffer, voiceName } = await synthesizeIndonesianSpeech(parsed.data);

    return new NextResponse(new Uint8Array(wavBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Length': String(wavBuffer.length),
        'X-TTS-Voice': voiceName,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error) {
    console.warn('Gemini TTS error:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        error: 'TTS_UNAVAILABLE',
        message: 'Suara AI natural sementara tidak tersedia, menggunakan suara browser.',
      },
      { status: 503 }
    );
  }
}
