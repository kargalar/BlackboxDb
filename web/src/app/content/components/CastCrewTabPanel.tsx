'use client';

import React, { useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ContentPerson } from '@/types/unified-content';
import { getProfileUrl } from '@/lib/image-utils';

interface CastCrewTabPanelProps {
  cast: ContentPerson[];
  crew: ContentPerson[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRoleLabel(role?: string, job?: string): string {
  const raw = (job || role || '').trim();
  if (!raw) return '';
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const CREW_PRIORITY: Record<string, number> = {
  director: 1,
  writer: 2,
  screenplay: 2,
  producer: 3,
  'executive producer': 4,
  composer: 5,
  music: 5,
  'original music composer': 5,
  cinematographer: 6,
  'director of photography': 6,
  cinematography: 6,
  editor: 7,
};

function getCrewPriority(roles: string[]): number {
  let best = 99;
  for (const r of roles) {
    const key = r.toLowerCase();
    if (CREW_PRIORITY[key] !== undefined && CREW_PRIORITY[key] < best) {
      best = CREW_PRIORITY[key];
    }
  }
  return best;
}

export const CastCrewTabPanel: React.FC<CastCrewTabPanelProps> = ({ cast, crew }) => {
  const t = useTranslations('ContentAbout');
  const castScrollRef = useRef<HTMLDivElement>(null);
  const crewScrollRef = useRef<HTMLDivElement>(null);

  const sortedCast = useMemo(() => {
    const seen = new Set<string>();
    return [...cast]
      .sort((a, b) => (a.creditOrder ?? Number.MAX_SAFE_INTEGER) - (b.creditOrder ?? Number.MAX_SAFE_INTEGER))
      .filter((member) => {
        const key = `${member.personId}-${member.character ?? ''}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [cast]);

  const mergedCrew = useMemo(() => {
    const byPerson = new Map<
      string,
      {
        personId: string | number;
        name: string;
        profileUrl?: string;
        roles: string[];
      }
    >();

    for (const member of crew) {
      const key = String(member.personId);
      const roleLabel = formatRoleLabel(member.role, member.job);
      const existing = byPerson.get(key);
      if (existing) {
        if (roleLabel && !existing.roles.some((r) => r.toLowerCase() === roleLabel.toLowerCase())) {
          existing.roles.push(roleLabel);
        }
        if (!existing.profileUrl && member.person.profileUrl) {
          existing.profileUrl = member.person.profileUrl;
        }
      } else {
        byPerson.set(key, {
          personId: member.personId,
          name: member.person.name,
          profileUrl: member.person.profileUrl,
          roles: roleLabel ? [roleLabel] : [],
        });
      }
    }

    return Array.from(byPerson.values()).sort(
      (a, b) => getCrewPriority(a.roles) - getCrewPriority(b.roles)
    );
  }, [crew]);

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 'left' | 'right') => {
    if (!ref.current) return;
    const distance = Math.max(320, ref.current.clientWidth * 0.75);
    ref.current.scrollBy({
      left: dir === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  if (sortedCast.length === 0 && mergedCrew.length === 0) {
    return <p className="text-sm text-zinc-400">{t('noCastOrCrew')}</p>;
  }

  return (
    <div className="space-y-7">
      {/* Cast Section */}
      {sortedCast.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-zinc-400">{t('cast')}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(castScrollRef, 'left')}
                aria-label="Scroll cast left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(castScrollRef, 'right')}
                aria-label="Scroll cast right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={castScrollRef}
            className="flex gap-3.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {sortedCast.map((member) => (
              <Link
                key={member.id}
                href={`/person/${member.personId}` as Route}
                className="w-[116px] shrink-0 group"
              >
                <div className="relative w-[116px] h-[156px] rounded-xl overflow-hidden bg-white/[0.06] border border-white/[0.06] mb-2">
                  {member.person.profileUrl ? (
                    <Image
                      src={getProfileUrl.card(member.person.profileUrl)}
                      alt={member.person.name}
                      fill
                      sizes="116px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#23211c] text-[#d4c398] font-bold text-lg">
                      {getInitials(member.person.name)}
                    </div>
                  )}
                </div>
                <p className="text-xs font-semibold text-zinc-100 group-hover:text-[#e7cf85] transition-colors line-clamp-2 leading-snug">
                  {member.person.name}
                </p>
                {member.character && (
                  <p
                    className="text-[11px] text-zinc-400 truncate mt-0.5"
                    title={member.character}
                  >
                    {member.character}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Crew Section */}
      {mergedCrew.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-zinc-400">{t('crew')}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(crewScrollRef, 'left')}
                aria-label="Scroll crew left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(crewScrollRef, 'right')}
                aria-label="Scroll crew right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={crewScrollRef}
            className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {mergedCrew.map((member) => (
              <Link
                key={member.personId}
                href={`/person/${member.personId}` as Route}
                className="flex items-center gap-3 shrink-0 min-w-[200px] max-w-[250px] rounded-xl p-1.5 -ml-1.5 hover:bg-white/[0.05] transition-colors group"
              >
                <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-[#2b2720] border border-white/[0.06] flex items-center justify-center">
                  {member.profileUrl ? (
                    <Image
                      src={getProfileUrl.card(member.profileUrl)}
                      alt={member.name}
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#d4c398]">
                      {getInitials(member.name)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-100 group-hover:text-[#e7cf85] transition-colors truncate">
                    {member.name}
                  </p>
                  {member.roles.length > 0 && (
                    <p
                      className="text-[11px] text-zinc-400 truncate mt-0.5"
                      title={member.roles.join(', ')}
                    >
                      {member.roles.join(', ')}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CastCrewTabPanel;
