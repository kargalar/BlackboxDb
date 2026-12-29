'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { ArrowRight, Dice5, Disc3, Drama, Film, Mic2, Search, Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslations } from 'next-intl';
import DashboardPage from './dashboard/page';
import { FilmIcon, TvIcon, GamepadIcon, BookIcon } from '@/components/atoms/icons/SidebarIcons';

type LandingPageProps = {
  user: ReturnType<typeof useAuth>['user'];
  loading: boolean;
};

function LandingPage({ user, loading }: LandingPageProps) {
  const t = useTranslations('Landing');
  const tMusic = useTranslations('Music');

  const features = [
    {
      icon: Film,
      title: t('features.watchlist.title'),
      description: t('features.watchlist.description'),
      accent: '#f1b248',
    },
    {
      icon: Star,
      title: t('features.rating.title'),
      description: t('features.rating.description'),
      accent: '#02a9ff',
    },
    {
      icon: Search,
      title: t('features.discover.title'),
      description: t('features.discover.description'),
      accent: '#50c878',
    },
  ];

  const contentTypes = [
    { icon: FilmIcon, label: t('contentTypes.movies'), href: '/explore/movie', accent: '#f1b248', featured: true },
    { icon: TvIcon, label: t('contentTypes.tvShows'), href: '/explore/tv', accent: '#02a9ff' },
    { icon: GamepadIcon, label: t('contentTypes.games'), href: '/explore/game', accent: '#50c878' },
    { icon: BookIcon, label: t('contentTypes.books'), href: '/explore/book', accent: '#f08a5d' },
    { icon: Disc3, label: tMusic('category'), href: '/explore/music', accent: '#e86ca8' },
    { icon: Dice5, label: t('contentTypes.boardGames'), href: '/explore/board-game', accent: '#f5c518' },
    { icon: Mic2, label: t('contentTypes.concerts'), href: '/explore/concert', accent: '#ff7a61' },
    { icon: Drama, label: t('contentTypes.theaters'), href: '/explore/theater', accent: '#b78bfa' },
  ];

  return (
    <div className="landing-page flex flex-col gap-[var(--sec)]">
      {/* Showcase Hero */}
      <section className="bb-surface relative overflow-hidden rounded-[var(--r-lg)] px-6 py-14 sm:px-12 sm:py-20 lg:py-24 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background:
              'radial-gradient(60% 55% at 50% 0%, var(--accent), transparent 72%)',
          }}
        />
        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--on)] px-4 py-1.5 mb-6">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            <span className="text-[13.2px] font-semibold tracking-wide uppercase text-[var(--on-in)]">
              {t('hero.eyebrow')}
            </span>
          </div>

          <h1 className="bb-display mb-6">
            <span>{t('hero.titlePart1')}</span>
            <br />
            <span className="text-[var(--fg-2)]">{t('hero.titlePart2')}</span>
          </h1>

          <p className="mx-auto mb-9 max-w-2xl text-[16.5px] leading-[1.55] text-[var(--fg-2)]">
            {t('hero.subtitle')}
          </p>

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/explore" className="bb-btn bb-btn--primary">
              <span>{t('actions.startExploring')}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>

            {user ? (
              <Link href={`/profile/${user.username}`} className="bb-btn bb-btn--secondary">
                {t('actions.goToProfile')}
              </Link>
            ) : loading ? (
              <div className="h-11 w-40 skeleton rounded-full" aria-hidden="true" />
            ) : (
              <Link href="/auth/register" className="bb-btn bb-btn--secondary">
                {t('actions.createAccount')}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Category Showcase (Section 5.2) */}
      <section>
        <h2 className="sr-only">{t('actions.startExploring')}</h2>
        <div className="bb-bento bb-stagger">
          {contentTypes.map((type) => (
            <Link
              key={type.label}
              href={type.href as Route}
              style={{ '--c': type.accent } as CSSProperties}
              className={`bb-card-glow group flex flex-col justify-between p-6 min-h-[140px] ${
                type.featured ? 'bb-bento__hero min-h-[240px] p-8' : ''
              }`}
            >
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] shadow-[var(--hairline)] transition-transform duration-300 group-hover:scale-105"
                style={{ color: type.accent }}
              >
                <type.icon className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="mt-6 flex items-end justify-between gap-2">
                <h3
                  className={`font-bold text-[var(--fg)] transition-colors group-hover:text-[var(--on-in)] ${
                    type.featured ? 'bb-bento-title-lg' : 'bb-bento-title'
                  }`}
                >
                  {type.label}
                </h3>
                <ArrowRight
                  className="h-5 w-5 text-[var(--fg-3)] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[var(--fg)] shrink-0"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="bb-h2">{t('features.title')}</h2>
        </div>
        <div className="grid grid-cols-1 gap-[var(--gap)] md:grid-cols-3 bb-stagger">
          {features.map((feature) => (
            <div
              key={feature.title}
              style={{ '--c': feature.accent } as CSSProperties}
              className="bb-card-glow p-7 flex flex-col gap-4"
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] shadow-[var(--hairline)]"
                style={{ color: feature.accent }}
              >
                <feature.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[19.8px] font-bold tracking-[-0.02em] text-[var(--fg)] mb-2">
                  {feature.title}
                </h3>
                <p className="text-[14.3px] leading-[1.5] text-[var(--fg-2)]">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const accessibility = useTranslations('Accessibility');

  if (loading) {
    return (
      <div
        className="flex min-h-[70vh] items-center justify-center"
        role="status"
        aria-label={accessibility('loading')}
      >
        <div className="h-11 w-11 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  if (user) {
    return <DashboardPage />;
  }

  return <LandingPage user={user} loading={loading} />;
}
