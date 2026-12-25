import { useTranslations } from 'next-intl';
import type { MusicAlbumCredit } from '@/lib/musicAlbum';

const displayFirst = new Map([
  ['vocal', 0],
  ['instrument', 1],
  ['producer', 2],
  ['composer', 3],
  ['lyricist', 4],
  ['recorded at', 5],
  ['mixed at', 6],
  ['mastered at', 7],
]);

export function MusicCreditList({ credits }: { credits: MusicAlbumCredit[] }) {
  const t = useTranslations('Music.catalog');
  const groups = new Map<string, { role: string; people: Map<string, MusicAlbumCredit> }>();
  const nameFor = (role: string) => {
    const key = `roles.${role.replace(/[^a-z0-9]+/gi, '-')}`;
    return t.has(key) ? t(key) : role.charAt(0).toUpperCase() + role.slice(1);
  };

  for (const credit of credits) {
    const roles =
      credit.role === 'instrument' && credit.attributes.length
        ? credit.attributes.map(nameFor)
        : [nameFor(credit.role)];
    for (const role of roles) {
      const group = groups.get(role) ?? { role: credit.role, people: new Map() };
      const current = group.people.get(credit.name);
      const attributes = [...new Set([...(current?.attributes ?? []), ...credit.attributes])];
      group.people.set(credit.name, { ...credit, url: current?.url ?? credit.url, attributes });
      groups.set(role, group);
    }
  }

  return (
    <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
      {[...groups.entries()]
        .sort(
          ([nameA, a], [nameB, b]) =>
            (displayFirst.get(a.role) ?? 20) - (displayFirst.get(b.role) ?? 20) ||
            nameA.localeCompare(nameB)
        )
        .map(([label, group]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-white/60">{label}</dt>
            <dd className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-sm text-white">
              {[...group.people.values()].map((credit, index) => (
                <span key={credit.name}>
                  {credit.url ? (
                    <a
                      href={credit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-white/35 underline-offset-4"
                    >
                      {credit.name}
                    </a>
                  ) : (
                    credit.name
                  )}
                  {credit.role !== 'instrument' && credit.attributes.length > 0 && (
                    <span className="text-white/55">
                      {' '}
                      ({credit.attributes.map(nameFor).join(', ')})
                    </span>
                  )}
                  {index < group.people.size - 1 ? ',' : ''}
                </span>
              ))}
            </dd>
          </div>
        ))}
    </dl>
  );
}
