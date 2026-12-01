import { ListMusic, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ConcertSetlistItem } from '@/lib/concertSetlist';

interface ContentSetlistTabProps {
  setlist: ConcertSetlistItem[];
}

export function ContentSetlistTab({ setlist }: ContentSetlistTabProps) {
  const t = useTranslations('Concerts.setlist');

  if (!setlist || setlist.length === 0) {
    return <p className="text-sm text-white/60">{t('empty')}</p>;
  }

  const ordered = [...setlist].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const firstEncoreIndex = ordered.findIndex((item) => item.isEncore);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="inline-flex items-center gap-2 text-base font-semibold text-white">
          <ListMusic size={18} className="text-violet-300" aria-hidden="true" />
          {t('title')}
        </h3>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/75">
          {t('trackCount', { count: ordered.length })}
        </span>
      </div>

      <ol className="space-y-1.5">
        {ordered.map((track, idx) => {
          const showEncoreDivider = firstEncoreIndex === idx;
          return (
            <li key={`${idx}-${track.title}`} className="space-y-1.5">
              {showEncoreDivider && (
                <div className="flex items-center gap-2 pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t('encore')}</span>
                  <div className="h-px flex-1 bg-amber-400/25" />
                </div>
              )}
              <div
                className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                  track.isEncore
                    ? 'bg-amber-500/10 border border-amber-400/20'
                    : 'bg-white/5 border border-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 text-right font-mono text-xs text-white/45">
                    {track.order ?? idx + 1}
                  </span>
                  <span className="font-medium text-white truncate">{track.title}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {track.note && (
                    <span className="text-xs text-white/60 italic">{track.note}</span>
                  )}
                  {track.isEncore && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-200">
                      {t('encore')}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
