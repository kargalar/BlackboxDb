'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { ArrowRight, Dice5, Disc3, Drama, Mic2 } from 'lucide-react';
import {
  FilmIcon,
  TvIcon,
  GamepadIcon,
  BookIcon,
  UserIcon,
  BuildingIcon,
} from '@/components/atoms/icons/SidebarIcons';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useTranslations } from 'next-intl';

export default function ExplorePage() {
  const { preferredContentTypes } = useUserPreferences();
  const t = useTranslations('Explore');
  const tMusic = useTranslations('Music');

  const allContentTypes = [
    {
      id: 'movies',
      typeId: 1,
      title: t('categories.movies'),
      description: t('categories.moviesDesc'),
      href: '/explore/movie' as Route,
      icon: FilmIcon,
      accent: '#f1b248',
    },
    {
      id: 'tv',
      typeId: 2,
      title: t('categories.tv'),
      description: t('categories.tvDesc'),
      href: '/explore/tv' as Route,
      icon: TvIcon,
      accent: '#02a9ff',
    },
    {
      id: 'games',
      typeId: 3,
      title: t('categories.games'),
      description: t('categories.gamesDesc'),
      href: '/explore/game' as Route,
      icon: GamepadIcon,
      accent: '#50c878',
    },
    {
      id: 'books',
      typeId: 4,
      title: t('categories.books'),
      description: t('categories.booksDesc'),
      href: '/explore/book' as Route,
      icon: BookIcon,
      accent: '#f08a5d',
    },
    {
      id: 'music',
      title: tMusic('category'),
      description: tMusic('description'),
      href: '/explore/music' as Route,
      icon: Disc3,
      accent: '#e86ca8',
    },
    {
      id: 'board-games',
      title: t('categories.boardGames'),
      description: t('categories.boardGamesDesc'),
      href: '/explore/board-game' as Route,
      icon: Dice5,
      accent: '#f5c518',
    },
    {
      id: 'concerts',
      title: t('categories.concerts'),
      description: t('categories.concertsDesc'),
      href: '/explore/concert' as Route,
      icon: Mic2,
      accent: '#ff7a61',
    },
    {
      id: 'theaters',
      title: t('categories.theater'),
      description: t('categories.theaterDesc'),
      href: '/explore/theater' as Route,
      icon: Drama,
      accent: '#b78bfa',
    },
  ];

  const entityTypes = [
    {
      id: 'persons',
      title: t('categories.persons'),
      description: t('categories.personsDesc'),
      href: '/explore/person' as Route,
      icon: UserIcon,
      accent: '#5b7fd6',
    },
    {
      id: 'companies',
      title: t('categories.companies'),
      description: t('categories.companiesDesc'),
      href: '/explore/company' as Route,
      icon: BuildingIcon,
      accent: '#5b7fd6',
    },
  ];

  const contentTypes = allContentTypes.filter(
    (type) => type.typeId === undefined || preferredContentTypes.includes(type.typeId)
  );

  const exploreOptions = [...contentTypes, ...entityTypes];

  return (
    <div className="explore-page page-shell flex flex-col gap-[var(--sec)]">
      {/* Page Header */}
      <header className="flex flex-col gap-2">
        <h1 className="bb-h1">{t('mainTitle')}</h1>
        <p className="text-[16.5px] text-[var(--fg-2)] max-w-2xl">{t('description')}</p>
      </header>

      {/* Asymmetric Bento Category Grid (Section 5.2) */}
      <section className="bb-bento bb-stagger">
        {exploreOptions.map((type, idx) => {
          const isHero = idx === 0;
          return (
            <Link
              key={type.id}
              href={type.href}
              style={{ '--c': type.accent } as CSSProperties}
              className={`bb-card-glow group flex flex-col justify-between p-6 min-h-[168px] ${
                isHero ? 'bb-bento__hero p-8 min-h-[260px]' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] shadow-[var(--hairline)] transition-transform duration-300 group-hover:scale-105 shrink-0"
                  style={{ color: type.accent }}
                >
                  <type.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <ArrowRight
                  className="h-5 w-5 text-[var(--fg-3)] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[var(--fg)]"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-6">
                <h2
                  className={`font-bold text-[var(--fg)] transition-colors group-hover:text-[var(--on-in)] ${
                    isHero ? 'bb-bento-title-lg mb-2' : 'bb-bento-title mb-1.5'
                  }`}
                >
                  {type.title}
                </h2>
                <p className="text-[14.3px] leading-[1.45] text-[var(--fg-3)] line-clamp-2">
                  {type.description}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Emotion Discovery Highlight Card */}
      <Link
        href="/explore/emotions"
        style={{ '--c': '#e86ca8' } as CSSProperties}
        className="bb-card-glow group flex items-center gap-5 p-6 sm:p-7"
      >
        <span className="text-3xl shrink-0" aria-hidden="true">
          😱 😭 😂
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[19.8px] font-bold tracking-[-0.02em] text-[var(--fg)] group-hover:text-[var(--on-in)] transition-colors">
            {t('emotionDiscovery.title')}
          </span>
          <span className="mt-1 block text-[14.3px] text-[var(--fg-2)]">
            {t('emotionDiscovery.description')}
          </span>
        </span>
        <span
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--fg)] transition-transform duration-300 group-hover:translate-x-1 shrink-0"
          aria-hidden="true"
        >
          <ArrowRight className="w-5 h-5" />
        </span>
      </Link>
    </div>
  );
}
