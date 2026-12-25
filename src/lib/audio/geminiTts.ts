export interface VoiceProfile {
  voiceName: string;
  label: string;
  gender: 'female' | 'male';
  tonePrompt: string;
}

export const GEMINI_TTS_MODEL = 'gemini-2.5-flash-preview-tts';

export const ALLOWED_GEMINI_VOICES = [
  'Aoede',
  'Kore',
  'Leda',
  'Puck',
  'Orus',
  'Charon',
  'Fenrir',
] as const;

export const INTERVIEW_VOICE_PROFILES: Record<string, VoiceProfile> = {
  ramah: {
    voiceName: 'Aoede',
    label: 'Rania (Wanita Hangat & Ramah)',
    gender: 'female',
    tonePrompt:
      'Bacakan kalimat berikut dalam Bahasa Indonesia dengan suara wanita pewawancara HR yang hangat, ramah, natural seperti manusia berbicara langsung, intonasi santai namun tetap profesional, tanpa terdengar seperti robot:',
  },
  tegas: {
    voiceName: 'Orus',
    label: 'Dimas (Pria Tegas & Profesional)',
    gender: 'male',
    tonePrompt:
      'Bacakan kalimat berikut dalam Bahasa Indonesia dengan suara pria pewawancara profesional yang tegas, jelas, tenang, berwibawa, dan natural seperti manusia berbicara di ruang rapat:',
  },
  stress: {
    voiceName: 'Charon',
    label: 'Bima (Pria Serius & Tajam)',
    gender: 'male',
    tonePrompt:
      'Bacakan kalimat berikut dalam Bahasa Indonesia dengan suara pria pewawancara senior yang serius, dalam, kritis, sedikit cepat dan penuh tekanan seperti stress interview nyata, tetap natural seperti manusia:',
  },
};

export function getVoiceProfileForStyle(
  style?: string | null,
  voiceNameOverride?: string | null
): VoiceProfile {
  const key = (style || 'ramah').toLowerCase();
  const base = INTERVIEW_VOICE_PROFILES[key] || INTERVIEW_VOICE_PROFILES.ramah;

  if (
    voiceNameOverride &&
    (ALLOWED_GEMINI_VOICES as readonly string[]).includes(voiceNameOverride)
  ) {
    return {
      ...base,
      voiceName: voiceNameOverride,
    };
  }

  return base;
}

/**
 * Membungkus raw PCM 16-bit signed little-endian mono menjadi file WAV yang bisa diputar di semua browser.
 */
export function pcmToWavBuffer(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Audio format = PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRateFromMime(mimeType?: string): number {
  if (!mimeType) return 24000;
  const match = mimeType.match(/rate=(\d+)/i);
  if (match?.[1]) {
    const rate = Number.parseInt(match[1], 10);
    if (Number.isFinite(rate) && rate >= 8000 && rate <= 48000) {
      return rate;
    }
  }
  return 24000;
}

/**
 * Menghasilkan audio WAV dari teks Bahasa Indonesia menggunakan Gemini 2.5 Flash TTS.
 */
export async function synthesizeIndonesianSpeech(params: {
  text: string;
  style?: string;
  voiceName?: string;
}): Promise<{ wavBuffer: Buffer; voiceName: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/['"]/g, '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi.');
  }

  const profile = getVoiceProfileForStyle(params.style, params.voiceName);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TTS_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `${profile.tonePrompt}\n\n"${params.text.trim()}"`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: profile.voiceName,
            },
          },
        },
      },
    }),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => null);
  const inlineData = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

  if (!res.ok || !inlineData?.data) {
    const errMsg =
      json?.error?.message || `Gemini TTS HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const pcmBuffer = Buffer.from(inlineData.data as string, 'base64');
  const sampleRate = parseSampleRateFromMime(inlineData.mimeType as string | undefined);
  const wavBuffer = pcmToWavBuffer(pcmBuffer, sampleRate);

  return {
    wavBuffer,
    voiceName: profile.voiceName,
  };
}
