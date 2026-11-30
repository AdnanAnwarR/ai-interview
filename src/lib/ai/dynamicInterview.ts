import { GoogleGenAI } from '@google/genai';
import { streamGeminiInterviewerReply } from './gemini';
import { streamInterviewerReply } from './claude';

export interface DynamicInterviewContext {
  company: string;
  position: string;
  level: string;
  style: 'ramah' | 'tegas' | 'stress' | string;
  totalQuestions: number;
  currentQuestionIndex?: number;
}

export const STYLE_DEFINITIONS = {
  ramah: {
    personaName: 'Sarah',
    roleTitle: 'Talent Acquisition & HR Specialist',
    toneDescription: 'Hangat, suportif, menenangkan, tersenyum, dan mengapresiasi kandidat agar tidak gugup.',
    promptInstruction: 'Gunakan nada bicara yang sangat ramah, hangat, santai, dan penuh empati. Apresiasi jawaban kandidat sebelum lanjut ke pertanyaan berikutnya. Tanyakan hal yang berfokus pada motivasi, dinamika tim, dan perkembangan diri.',
  },
  tegas: {
    personaName: 'Alex',
    roleTitle: 'Senior Tech Lead & Hiring Manager',
    toneDescription: 'Profesional, lugas, to the point, terstruktur, tanpa basa-basi, fokus pada kompetensi riil.',
    promptInstruction: 'Gunakan nada bicara yang profesional, tegas, lugas, dan efisien. Jangan bertele-tele. Tanyakan hal yang berfokus pada hasil terukur, metodologi kerja, efisiensi eksekusi, dan akurasi teknis.',
  },
  stress: {
    personaName: 'Arya',
    roleTitle: 'Executive Reviewer & Challenging Lead',
    toneDescription: 'Kritis, analitis, menantang asumsi, menyelidik lebih dalam untuk menguji ketahanan mental di bawah tekanan.',
    promptInstruction: 'Gunakan nada bicara yang menantang, analitis, tajam, dan sedikit skeptis namun tetap beretika profesional. Uji logika pelamar, minta bukti konkret, dan tanyakan skenario krisis atau kegagalan ekstrem.',
  },
};

/**
 * Menghasilkan kalimat pembuka wawancara yang disesuaikan secara unik dengan gaya wawancara
 */
export async function generateDynamicOpeningGreeting(ctx: DynamicInterviewContext): Promise<string> {
  const { company, position, level, style } = ctx;
  const currentStyle = (style === 'stress' ? 'stress' : style === 'tegas' ? 'tegas' : 'ramah') as 'ramah' | 'tegas' | 'stress';
  const meta = STYLE_DEFINITIONS[currentStyle];
  const levelText = level === 'magang' ? 'Magang' : level === 'junior' ? 'Junior' : 'Fresh Graduate';

  const apiKey = process.env.GEMINI_API_KEY;

  // 1. Coba panggil Gemini jika key terpasang
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
      const prompt = `Kamu adalah ${meta.personaName}, seorang ${meta.roleTitle} di ${company}. Kamu sedang memulai sesi wawancara langsung untuk posisi ${position} (level: ${levelText}).
GAYA KAMU: ${meta.toneDescription}
INSTRUKSI:
${meta.promptInstruction}
TUGAS: Berikan sapaan pembuka wawancara sepanjang 2-3 kalimat santai tapi berkarakter kuat sesuai gayamu.
1. Sapa kandidat dengan gayamu (${meta.personaName}).
2. Jelaskan sekilas suasana sesi wawancara ini.
3. Ajukan Pertanyaan ke-1 (perkenalan diri dan motivasi) yang gayanya mencerminkan kepribadianmu. Pertanyaan pembuka ini sudah dihitung sebagai pertanyaan pertama dalam sesi wawancara.
JANGAN gunakan kalimat template seperti "Selamat datang di sesi wawancara untuk posisi...".`;

      for (const model of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash']) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: {
              temperature: 0.9,
              maxOutputTokens: 250,
            },
          });

          if (res.text && res.text.trim().length > 20) {
            return res.text.trim();
          }
        } catch {
          // coba model berikutnya
        }
      }
    } catch (err) {
      console.warn('Gemini dynamic opening generation failed, using tailored style library:', err);
    }
  }

  // 2. Fallback Beragam sesuai Gaya yang Dipilih
  if (currentStyle === 'ramah') {
    const ramahOpenings = [
      `Halo! Senang sekali bisa tatap muka langsung hari ini. Saya Sarah dari tim HR di ${company}. Santai saja ya, anggap ini obrolan dua arah yang menyenangkan. Boleh ceritakan sedikit tentang dirimu dan apa yang membuatmu tertarik melamar posisi ${position} di sini?`,
      `Hai, salam kenal! Gimana kabarnya hari ini? Semoga dalam keadaan fit ya. Saya Sarah yang akan menemani sesi ngobrol kita hari ini untuk role ${position} di ${company}. Yuk, boleh perkenalkan dirimu secara singkat?`,
      `Halo, selamat datang! Terima kasih banyak sudah meluangkan waktu buat hadir. Saya Sarah di ${company}. Hari ini kita bakal ngobrol santai seputar minat dan potensimu di bidang ${position}. Boleh mulai dengan ceritakan tentang dirimu?`,
    ];
    return ramahOpenings[Math.floor(Math.random() * ramahOpenings.length)];
  }

  if (currentStyle === 'tegas') {
    const tegasOpenings = [
      `Halo, salam kenal. Saya Alex, lead interviewer di ${company}. Hari ini kita akan fokus meninjau kesiapan dan kualifikasi profesionalmu untuk posisi ${position}. Agar sesi kita efektif, silakan mulai dengan ringkasan profilmu dan alasan memilih posisi ini.`,
      `Selamat siang. Saya Alex dari tim ${company}. Pada sesi ini saya ingin memahami secara lugas kesiapan kompetensi kamu untuk role ${position}. Bisakah kamu perkenalkan dirimu secara ringkas dan to the point?`,
      `Halo, terima kasih atas kehadirannya. Saya Alex dari ${company}. Kita langsung mulai saja ya. Jelaskan gambaran singkat keahlian teknismu dan apa kontribusi nyata yang bisa kamu bawa untuk posisi ${position}.`,
    ];
    return tegasOpenings[Math.floor(Math.random() * tegasOpenings.length)];
  }

  // Menantang / Stress
  const stressOpenings = [
    `Halo. Saya Arya dari ${company}. Di divisi kami, dinamika kerja untuk posisi ${position} sangat menuntut ketahanan mental dan problem solving cepat. Untuk mengawali, coba jelaskan mengapa kamu merasa siap mengisi posisi ini dibanding puluhan kandidat lain?`,
    `Salam kenal, saya Arya dari ${company}. Wawancara ini akan menguji kedalaman cara berpikirmu dalam situasi sulit. Sebelum kita masuk ke studi kasus teknis, coba perkenalkan dirimu dan buktikan bahwa kamu bukan tipikal pelamar biasa.`,
    `Halo. Saya Arya, reviewer teknis di ${company}. Posisi ${position} ini butuh orang yang tahan banting dan punya solusi konkret di bawah tekanan. Coba perkenalkan latar belakangmu secara kritis dan mengapa kami harus mempertimbangkanmu.`,
  ];
  return stressOpenings[Math.floor(Math.random() * stressOpenings.length)];
}

/**
 * Stream balasan AI pewawancara:
 * Mengalirkan pertanyaan lanjutan yang gayanya sangat berbeda antara Ramah, Tegas, dan Menantang
 */
export async function streamDynamicInterviewerReply(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  systemPrompt: string,
  ctx: DynamicInterviewContext
): Promise<ReadableStream<Uint8Array>> {
  const currentStyle = (ctx.style === 'stress' ? 'stress' : ctx.style === 'tegas' ? 'tegas' : 'ramah') as 'ramah' | 'tegas' | 'stress';
  const meta = STYLE_DEFINITIONS[currentStyle];

  // Sesuaikan system prompt agar Gemini/Claude mengadopsi persona gaya secara penuh
  const tailoredSystemPrompt = `${systemPrompt}

PERHATIAN GAYA WAWANCARA WAJIB:
- Kamu adalah ${meta.personaName} (${meta.roleTitle}).
- GAYA UTAMA: ${meta.toneDescription}
- INSTRUKSI: ${meta.promptInstruction}
- Pertahankan nada bicara ini secara konsisten di setiap giliran pertanyaan.`;

  // 0. Jika ini giliran terakhir (5/5, 8/8, atau 10/10), pastikan AI HANYA memberikan penutupan tanpa pertanyaan lagi
  if (ctx.currentQuestionIndex && ctx.currentQuestionIndex >= ctx.totalQuestions) {
    return createDeterministicClosingStream(messages, ctx);
  }

  // 1. Coba Gemini Streaming
  try {
    const geminiStream = await streamGeminiInterviewerReply(messages, tailoredSystemPrompt);
    if (geminiStream) {
      return geminiStream;
    }
  } catch (err) {
    console.warn('Gemini stream error, trying fallback:', err);
  }

  // 2. Coba Claude Streaming
  try {
    const claudeStream = await streamInterviewerReply(messages, tailoredSystemPrompt);
    if (claudeStream) {
      return claudeStream;
    }
  } catch (err) {
    console.warn('Claude stream error, using intelligent stylized simulator:', err);
  }

  // 3. Fallback Contextual Simulator Berdasarkan Gaya yang Dipilih
  return createStylizedContextualStream(messages, ctx);
}

/**
 * Generator Respon Alami Berdasarkan 3 Gaya Wawancara (Ramah / Tegas / Menantang)
 */
function createStylizedContextualStream(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  ctx: DynamicInterviewContext
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const currentQ = ctx.currentQuestionIndex || 2;
  const currentStyle = (ctx.style === 'stress' ? 'stress' : ctx.style === 'tegas' ? 'tegas' : 'ramah') as 'ramah' | 'tegas' | 'stress';

  let reaction = '';
  let nextQuestion = '';

  if (currentStyle === 'ramah') {
    // GAYA RAMAH (Sarah) - Hangat, apresiatif, membimbing
    const friendlyReactions = [
      'Wah menarik sekali ceritamu, terima kasih sudah berbagi ya.',
      'Keren, saya sangat mengapresiasi antusiasme dan cara kamu menyampaikannya.',
      'Bagus sekali, saya bisa melihat semangat belajarmu yang sangat positif.',
      'Senang mendengarnya, itu modal awal yang berharga sekali untuk fresh graduate.',
    ];
    reaction = friendlyReactions[Math.floor(Math.random() * friendlyReactions.length)];

    if (currentQ < ctx.totalQuestions) {
      if (currentQ <= 1) {
        nextQuestion = `Boleh ceritakan salah satu proyek atau pengalaman paling berkesan yang pernah kamu kerjakan, dan apa bagian yang paling bikin kamu bangga?`;
      } else if (currentQ === 2) {
        nextQuestion = `Dalam bekerja, tentu kita sering berkolaborasi dengan banyak orang. Pernahkah kamu ada di situasi di mana tim saling berbeda pendapat, dan bagaimana caramu menjaga suasana tetap positif sambil mencari solusi bersama?`;
      } else {
        nextQuestion = `Menurut pandangan pribadimu, lingkungan kerja dan dukungan seperti apa yang paling bisa membantumu bertumbuh maksimal di ${ctx.company}?`;
      }
    } else {
      nextQuestion = `Terima kasih banyak atas seluruh jawaban dan ceritamu hari ini. Sesi wawancara kita telah selesai, semoga sukses untuk tahap selanjutnya!`;
    }
  } else if (currentStyle === 'tegas') {
    // GAYA TEGAS (Alex) - Profesional, to the point, metrik & kompetensi
    const firmReactions = [
      'Baik, saya catat poin penting tersebut.',
      'Penjelasan cukup jelas dan terstruktur. Mari kita lihat aspek teknisnya.',
      'Cukup padat. Sekarang kita fokus ke efisiensi eksekusinya.',
      'Saya paham pendekatannya. Mari kita bedah lebih spesifik.',
    ];
    reaction = firmReactions[Math.floor(Math.random() * firmReactions.length)];

    if (currentQ < ctx.totalQuestions) {
      if (currentQ <= 1) {
        nextQuestion = `Sebutkan metodologi kerja atau alur spesifik yang kamu gunakan saat menyelesaikan tugas dengan deadline ketat, dan bagaimana kamu mengukur hasilnya?`;
      } else if (currentQ === 2) {
        nextQuestion = `Ketika kamu menghadapi dua prioritas pekerjaan yang sama-sama mendesak dari atasan dan rekan tim, kriteria objektif apa yang kamu pakai untuk menentukan prioritas pertama?`;
      } else {
        nextQuestion = `Untuk posisi ${ctx.position} ini, apa keahlian teknis terkuatmu yang siap langsung kamu terapkan di minggu pertama bekerja di ${ctx.company}?`;
      }
    } else {
      nextQuestion = `Baik, seluruh pertanyaan dalam sesi wawancara ini telah selesai dijawab. Terima kasih atas waktunya.`;
    }
  } else {
    // GAYA MENANTANG / STRESS (Arya) - Kritis, menguji asumsi, logika di bawah tekanan
    const challengingReactions = [
      'Itu pendekatan standar yang sering saya dengar. Namun di kondisi riil, sering kali banyak kendala yang tak terduga.',
      'Menarik, tapi saya melihat ada celah risiko cukup besar dalam strategi yang kamu jelaskan tadi.',
      'Jawaban kamu terdengar teoritis. Saya ingin melihat pembuktian konkretnya.',
      'Cukup percaya diri, tapi mari kita uji seberapa kokoh argumenmu jika situasinya berbalik.',
    ];
    reaction = challengingReactions[Math.floor(Math.random() * challengingReactions.length)];

    if (currentQ < ctx.totalQuestions) {
      if (currentQ <= 1) {
        nextQuestion = `Ceritakan kegagalan atau kesalahan terbesar yang pernah kamu perbuat dalam proyek, dan apa tindakan konkret yang kamu lakukan saat semua orang menyalahkan hasil kerjamu?`;
      } else if (currentQ === 2) {
        nextQuestion = `Bagaimana jika atasanmu meminta solusi yang kamu tahu secara teknis keliru dan berbahaya, sementara tenggat waktu tinggal beberapa jam? Apa tindakan tegasmu?`;
      } else {
        nextQuestion = `Banyak pelamar untuk posisi ${ctx.position} di ${ctx.company} memiliki pengalaman lebih banyak darimu. Beri saya 1 alasan paling kritis mengapa kami tidak boleh menolakmu hari ini?`;
      }
    } else {
      nextQuestion = `Sesi wawancara kritis hari ini telah resmi selesai. Terima kasih atas jawaban dan ketahananmu selama sesi berlangsung.`;
    }
  }

  const fullReply = `${reaction} ${nextQuestion}`.trim();
  const tokens = fullReply.split(/(\s+)/);

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const token of tokens) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: token })}\n\n`));
        await new Promise((r) => setTimeout(r, 22));
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
}

/**
 * Penutupan deterministik pada pertanyaan terakhir (5/5, 8/8, atau 10/10):
 * Menjamin AI tidak pernah mengajukan pertanyaan baru atau kalimat tanya di akhir sesi.
 */
async function createDeterministicClosingStream(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  ctx: DynamicInterviewContext
): Promise<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder();
  const currentStyle = (ctx.style === 'stress' ? 'stress' : ctx.style === 'tegas' ? 'tegas' : 'ramah') as 'ramah' | 'tegas' | 'stress';
  const meta = STYLE_DEFINITIONS[currentStyle];
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';

  const fallbackClosing =
    currentStyle === 'ramah'
      ? `Terima kasih banyak atas seluruh cerita dan jawabanmu hari ini untuk posisi ${ctx.position} di ${ctx.company}. Sesi wawancara kita telah selesai, semoga sukses untuk tahap selanjutnya!`
      : currentStyle === 'tegas'
      ? `Baik, seluruh pertanyaan untuk posisi ${ctx.position} di ${ctx.company} telah selesai dijawab. Terima kasih atas waktu dan partisipasi Anda hari ini.`
      : `Seluruh rangkaian wawancara kritis untuk posisi ${ctx.position} di ${ctx.company} telah resmi selesai. Terima kasih atas ketahanan dan jawaban yang kamu berikan hari ini.`;

  let finalClosing = fallbackClosing;
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && apiKey.trim().length > 10 && lastUserMessage) {
    try {
      const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
      const closingPrompt = `Kamu adalah ${meta.personaName} (${meta.roleTitle}) di ${ctx.company}.
GAYA: ${meta.toneDescription}
Kandidat baru saja memberikan jawaban terakhirnya: "${lastUserMessage.slice(0, 500)}"
TUGAS: Berikan 1-2 kalimat penutup wawancara yang mengapresiasi jawaban terakhir kandidat lalu menutup sesi wawancara secara resmi dengan ucapan terima kasih.
ATURAN MUTLAK:
- DILARANG bertanya apa pun (termasuk "apakah ada pertanyaan?").
- DILARANG menggunakan tanda tanya (?) atau format markdown (*, _, #).`;

      for (const model of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash']) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: closingPrompt }] }],
            config: { temperature: 0.6, maxOutputTokens: 140 },
          });
          const raw = (res.text || '').replace(/<\/?[^>]+(>|$)/g, '').replace(/[*_`~#]/g, '').trim();
          if (raw.length > 15) {
            // Hapus kalimat apa pun yang mengandung tanda tanya agar 100% bebas pertanyaan
            const safeSentences = raw
              .split(/(?<=[.!?])\s+/)
              .filter((s) => !s.includes('?') && !/\b(apakah ada|ingin kamu tanyakan|mau ditanyakan)\b/i.test(s));
            if (safeSentences.length > 0) {
              const joined = safeSentences.join(' ').trim();
              finalClosing = /selesai|terima kasih|berakhir/i.test(joined)
                ? joined
                : `${joined} Sesi wawancara telah selesai, terima kasih atas waktunya.`;
            }
            break;
          }
        } catch {
          // coba model berikutnya
        }
      }
    } catch {
      // gunakan fallbackClosing
    }
  }

  const tokens = finalClosing.split(/(\s+)/);
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const token of tokens) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: token })}\n\n`));
        await new Promise((r) => setTimeout(r, 20));
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
}
