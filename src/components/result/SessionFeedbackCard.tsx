'use client';

import React, { useState } from 'react';
import { Star, MessageSquareHeart, CheckCircle2, Loader2, Send } from 'lucide-react';

export interface SavedSessionFeedback {
  rating: number;
  tags?: string[];
  comment?: string;
  submittedAt?: string;
}

interface SessionFeedbackCardProps {
  sessionId: string;
  initialFeedback?: SavedSessionFeedback | null;
}

const FEEDBACK_TAGS = [
  'Suara AI natural',
  'Pertanyaan relevan',
  'Evaluasi STAR membantu',
  'Tampilan mudah dipakai',
  'Perlu perbaikan suara',
  'Respons AI agak lambat',
];

export const SessionFeedbackCard: React.FC<SessionFeedbackCardProps> = ({
  sessionId,
  initialFeedback,
}) => {
  const [rating, setRating] = useState<number>(initialFeedback?.rating || 0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>(initialFeedback?.tags || []);
  const [comment, setComment] = useState<string>(initialFeedback?.comment || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saved, setSaved] = useState<boolean>(Boolean(initialFeedback?.rating));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleTag = (tag: string) => {
    setSaved(false);
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setErrorMsg('Pilih rating 1–5 bintang terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/interviews/${sessionId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          tags: selectedTags,
          comment: comment.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Gagal menyimpan feedback.');
      }

      setSaved(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim feedback.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStar = hoverRating || rating;

  return (
    <section className="rounded-3xl bg-white border border-[#D2E2F7] p-6 sm:p-8 shadow-sm print:hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1B2A41] flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-[#F26A2B]" />
            Bagaimana Pengalaman Wawancara Anda?
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Feedback Anda membantu kami membuat suara AI, pertanyaan, dan evaluasi semakin baik.
          </p>
        </div>

        {saved && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold self-start sm:self-auto">
            <CheckCircle2 className="w-4 h-4" />
            Feedback Tersimpan
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Rating Bintang */}
        <div>
          <label className="block text-xs font-bold text-[#1B2A41] mb-2">
            Penilaian Sesi
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setRating(value);
                  setSaved(false);
                  setErrorMsg(null);
                }}
                onMouseEnter={() => setHoverRating(value)}
                onMouseLeave={() => setHoverRating(0)}
                aria-label={`Beri ${value} bintang`}
                className="p-1.5 rounded-xl hover:bg-amber-50 transition-colors cursor-pointer"
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    value <= activeStar
                      ? 'fill-[#FFC857] text-[#F59E0B]'
                      : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="text-xs font-bold text-[#2F67BB] ml-2">
                {rating}/5
              </span>
            )}
          </div>
        </div>

        {/* Tag Cepat */}
        <div>
          <label className="block text-xs font-bold text-[#1B2A41] mb-2">
            Hal yang paling terasa (opsional)
          </label>
          <div className="flex flex-wrap gap-2">
            {FEEDBACK_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2F67BB] border-[#2F67BB] text-white'
                      : 'bg-[#F6F9FE] border-[#D2E2F7] text-[#1B2A41] hover:border-[#4A8DF0]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Komentar */}
        <div>
          <label className="block text-xs font-bold text-[#1B2A41] mb-2">
            Saran atau komentar tambahan (opsional)
          </label>
          <textarea
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              setSaved(false);
            }}
            placeholder="Ceritakan apa yang sudah bagus atau apa yang perlu kami tingkatkan..."
            className="w-full rounded-2xl border border-slate-200 focus:border-[#2F67BB] px-4 py-3 text-xs sm:text-sm outline-hidden resize-none"
          />
          <div className="text-[11px] text-slate-400 text-right mt-1">
            {comment.length}/500
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-3 rounded-2xl bg-[#2F67BB] hover:bg-[#1B2A41] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyimpan Feedback...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>{saved ? 'Perbarui Feedback' : 'Kirim Feedback'}</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
};
