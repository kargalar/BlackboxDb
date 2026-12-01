import type { ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import type { BoardGameGeekDetails } from '@/types/unified-content';

function SourceList({ label, items }: { label: string; items: ReactNode[] }) {
  if (!items.length) return null;
  return (
    <details className="space-y-2">
      <summary className="cursor-pointer font-medium text-white/90">{label}</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-white/75">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </details>
  );
}

export function ContentBoardGameGeekDetails({ details }: { details: BoardGameGeekDetails }) {
  const t = useTranslations('BoardGames');
  const format = useFormatter();
  const { year, mechanics, families, expansions, implementations, versions, ranks, polls } = details;
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-medium text-gray-200">BoardGameGeek</h3>
      {year && <p className="text-sm text-white/75">{t('bggYear', { year: String(year) })}</p>}
      <SourceList label={t('bggRanks')} items={ranks.map(({ name, rank }) => `${name} #${format.number(rank)}`)} />
      <SourceList label={t('bggMechanics')} items={mechanics} />
      <SourceList label={t('bggFamilies')} items={families} />
      <SourceList label={t('expansions')} items={expansions.map(({ id, name }) => (
        <a className="hover:underline" href={`https://boardgamegeek.com/boardgameexpansion/${id}`} target="_blank" rel="noreferrer">
          {name}
        </a>
      ))} />
      <SourceList label={t('bggImplementations')} items={implementations.map(({ id, name, inbound }) => (
        <a className="hover:underline" href={`https://boardgamegeek.com/boardgame/${id}`} target="_blank" rel="noreferrer">
          {t(inbound ? 'bggReimplements' : 'bggReimplementedBy', { name })}
        </a>
      ))} />
      <SourceList label={t('editions')} items={versions.map(({ id, title, year, languages }) => (
        <span>
          <a className="hover:underline" href={`https://boardgamegeek.com/boardgameversion/${id}`} target="_blank" rel="noreferrer">
            {title}{year && ` (${year})`}
          </a>
          {languages.length > 0 && <span className="text-white/60"> · {languages.join(', ')}</span>}
        </span>
      ))} />
      {polls.map(({ title, groups }) => (
        <SourceList key={title} label={title} items={groups.map(({ name, results }) => (
          <span>
            {name && <span className="mr-2 font-medium">{name}</span>}
            {results.map((result) => `${result.name} (${format.number(result.votes)})`).join(' · ')}
          </span>
        ))} />
      ))}
    </section>
  );
}
