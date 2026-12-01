import Link from 'next/link';
import Image from 'next/image';
import { Clock, Users } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { UnifiedContent } from '@/types/unified-content';

export function ContentBoardGameSummary({ content }: { content: UnifiedContent }) {
  const t = useTranslations('BoardGames');
  const format = useFormatter();
  const { minPlayers, maxPlayers, runtime, expansionParentId, boardGameGeek } = content;
  const { average, weight, minAge, minTime, maxTime, votes } = boardGameGeek ?? {};
  const minutes = runtime || minTime || maxTime;
  const playTime = minTime && maxTime && minTime !== maxTime
    ? t('bggTimeRange', { min: minTime, max: maxTime })
    : minutes ? t('minutes', { count: minutes }) : null;
  let players = null;

  if (minPlayers && maxPlayers) {
    players =
      minPlayers === maxPlayers
        ? t('playerCount', { count: minPlayers })
        : t('playerRange', { min: minPlayers, max: maxPlayers });
  } else if (minPlayers) {
    players = t('atLeastPlayers', { count: minPlayers });
  } else if (maxPlayers) {
    players = t('upToPlayers', { count: maxPlayers });
  }

  if (!players && !playTime && !expansionParentId && !boardGameGeek) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/80">
      {players && (
        <span className="inline-flex items-center gap-1.5">
          <Users size={16} aria-hidden="true" />
          {players}
        </span>
      )}
      {playTime && (
        <span className="inline-flex items-center gap-1.5">
          <Clock size={16} aria-hidden="true" />
          {playTime}
        </span>
      )}
      {minAge && <span>{t('bggAge', { age: minAge })}</span>}
      {weight && <span>{t('bggWeight', { weight: format.number(weight, { maximumFractionDigits: 2 }) })}</span>}
      {boardGameGeek && (
        <div className="inline-flex flex-wrap items-center gap-2">
          <a
            href={`https://boardgamegeek.com/boardgame/${boardGameGeek.id}`}
            target="_blank"
            rel="noreferrer"
            className="rounded bg-white px-2 py-1"
          >
            <Image src="/powered-by-bgg.png" alt="Powered by BoardGameGeek" width={104} height={31} />
          </a>
          {average && (
            <span>
              {t('bggAverage', { rating: format.number(average, { maximumFractionDigits: 2 }) })}
              {votes && <span className="ml-1.5 text-white/60">({t('bggVotes', { count: votes })})</span>}
            </span>
          )}
        </div>
      )}
      {expansionParentId && (
        <Link
          href={`/content/board-game/${expansionParentId}`}
          className="text-violet-200 hover:underline"
        >
          {t('parentGame')}
        </Link>
      )}
    </div>
  );
}

export function ContentBoardGameGuide({ content }: { content: UnifiedContent }) {
  const t = useTranslations('BoardGames');
  return (
    <p className="max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-white/75">
      {content.howToPlay?.trim() || t('noInstructions')}
    </p>
  );
}
