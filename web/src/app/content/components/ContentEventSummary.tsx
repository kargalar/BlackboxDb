import { BookOpen, Calendar, Clock, MapPin, Sparkles, Users } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { UnifiedContent } from '@/types/unified-content';

interface ContentEventSummaryProps {
  content: UnifiedContent;
  type: string;
}

export function ContentEventSummary({ content, type }: ContentEventSummaryProps) {
  const tConcerts = useTranslations('Concerts');
  const tTheaters = useTranslations('Theaters');
  const format = useFormatter();

  const isConcert = type === 'concert';
  const isTheater = type === 'theater';
  if (!isConcert && !isTheater) return null;

  const locationParts = [content.venueName, content.venueCity, content.venueCountry].filter(
    Boolean
  );
  const locationText = locationParts.join(', ');

  const formatDuration = (minutes?: number | null) => {
    if (!minutes || minutes <= 0) return null;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0 && mins > 0) return `${hours}s ${mins}dk`;
    if (hours > 0) return `${hours}s`;
    return `${mins}dk`;
  };

  const durationText = formatDuration(content.runtime);

  const actText = (() => {
    if (!isTheater) return null;
    const parts: string[] = [];
    if (content.actCount && content.actCount > 0) {
      parts.push(tTheaters('actsCount', { count: content.actCount }));
    }
    if (
      content.intermissionCount !== null &&
      content.intermissionCount !== undefined &&
      content.intermissionCount > 0
    ) {
      parts.push(tTheaters('intermissionsCount', { count: content.intermissionCount }));
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  })();

  const hasAnyItem = Boolean(
    (isConcert && (content.concertType || content.tourName)) ||
      (isTheater &&
        (content.stageFormat || content.seasonLabel || actText || content.originalWork)) ||
      locationText ||
      content.venueCapacity ||
      durationText
  );

  if (!hasAnyItem) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/80">
      {isConcert && content.concertType && (
        <span className="rounded-full bg-violet-500/20 border border-violet-400/30 px-2.5 py-0.5 text-xs font-medium text-violet-200">
          {tConcerts.has(`concertTypes.${content.concertType}`)
            ? tConcerts(`concertTypes.${content.concertType}`)
            : content.concertType}
        </span>
      )}
      {isTheater && content.stageFormat && (
        <span className="rounded-full bg-rose-500/20 border border-rose-400/30 px-2.5 py-0.5 text-xs font-medium text-rose-200">
          {tTheaters.has(`stageFormats.${content.stageFormat}`)
            ? tTheaters(`stageFormats.${content.stageFormat}`)
            : content.stageFormat}
        </span>
      )}
      {isConcert && content.tourName && (
        <span className="inline-flex items-center gap-1.5 text-white/85">
          <Sparkles size={15} className="text-amber-300" aria-hidden="true" />
          {content.tourName}
        </span>
      )}
      {isTheater && content.seasonLabel && (
        <span className="inline-flex items-center gap-1.5 text-white/85">
          <Calendar size={15} className="text-violet-300" aria-hidden="true" />
          {content.seasonLabel}
        </span>
      )}
      {actText && <span>{actText}</span>}
      {durationText && (
        <span className="inline-flex items-center gap-1.5">
          <Clock size={15} aria-hidden="true" />
          {durationText}
        </span>
      )}
      {locationText && (
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={15} className="text-sky-300" aria-hidden="true" />
          {locationText}
        </span>
      )}
      {content.venueCapacity && (
        <span className="inline-flex items-center gap-1.5">
          <Users size={15} aria-hidden="true" />
          {tConcerts('capacityValue', { count: format.number(content.venueCapacity) })}
        </span>
      )}
      {isTheater && content.originalWork && (
        <span className="inline-flex items-center gap-1.5 text-white/75">
          <BookOpen size={15} aria-hidden="true" />
          {content.originalWork}
        </span>
      )}
    </div>
  );
}
