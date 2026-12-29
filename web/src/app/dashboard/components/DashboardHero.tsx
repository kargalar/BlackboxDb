'use client';

import { useTranslations as useUiTranslations } from 'next-intl';
import { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useQuery } from '@apollo/client/react';
import { useAuth } from '@/contexts/AuthContext';
import type { UnifiedContent } from '@/types/unified-content';
import { GET_EDITOR_PICKS, type EditorPick } from '@/services/graphql/editorPicks';
import type { ContentType } from '../types';

const CONTENT_TYPE_SLUGS: Record<number, string> = {
  1: 'movie',
  2: 'tv',
  3: 'game',
  4: 'book',
};

const CATEGORIES = [
  { id: 1, slug: 'movie', accent: '#f1b248' },
  { id: 2, slug: 'tv', accent: '#02a9ff' },
  { id: 3, slug: 'game', accent: '#50c878' },
  { id: 4, slug: 'book', accent: '#f08a5d' },
];

interface DashboardHeroProps {
  content?: UnifiedContent | null;
  isLoading?: boolean;
  onAddToList?: (content: UnifiedContent, contentType: ContentType) => void;
  fallbackContents?: Partial<Record<number, UnifiedContent | null>>;
  preferredContentTypes?: number[];
}

function getYear(content: UnifiedContent) {
  const date = content.releaseDate || content.firstAirDate || content.publishedDate;
  return date ? date.slice(0, 4) : '';
}

function formatRuntime(minutes?: number) {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours && remainingMinutes) return `${hours}h ${remainingMinutes}m`;
  if (hours) return `${hours}h`;
  return `${remainingMinutes}m`;
}

export default function DashboardHero({
  content: singleContentProp,
  isLoading = false,
  fallbackContents,
  preferredContentTypes,
}: DashboardHeroProps) {
  const translateUi = useUiTranslations('Ui');
  const t = useTranslations('Dashboard');
  const { isPrivileged } = useAuth();

  const { data: picksData, loading: picksLoading } = useQuery<{ editorPicks: EditorPick[] }>(
    GET_EDITOR_PICKS,
    { fetchPolicy: 'cache-first' }
  );

  const picksByType = useMemo(() => {
    const map: Record<number, EditorPick[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    if (picksData?.editorPicks) {
      picksData.editorPicks.forEach((p) => {
        if (!map[p.contentTypeId]) map[p.contentTypeId] = [];
        map[p.contentTypeId].push(p);
      });
    }
    return map;
  }, [picksData]);

  const availableCategories = useMemo(() => {
    if (!preferredContentTypes || preferredContentTypes.length === 0) {
      return CATEGORIES;
    }
    return CATEGORIES.filter((c) => preferredContentTypes.includes(c.id));
  }, [preferredContentTypes]);

  const [activeTypeId, setActiveTypeId] = useState<number>(() => {
    return availableCategories[0]?.id || 1;
  });

  const activeCategory = availableCategories.find((c) => c.id === activeTypeId) || CATEGORIES[0];

  const activeItems = useMemo(() => {
    const list = picksByType[activeTypeId] || [];
    if (list.length > 0) {
      return list.map((item) => ({
        content: item.content,
        label: item.label || t('hero.defaultBadge'),
        imageUrl: item.imageUrl,
      }));
    }

    const fallback =
      fallbackContents?.[activeTypeId] || (activeTypeId === 1 ? singleContentProp : null);
    if (fallback) {
      return [
        {
          content: fallback,
          label: t('hero.featured'),
          imageUrl: undefined,
        },
      ];
    }

    return [];
  }, [picksByType, activeTypeId, fallbackContents, singleContentProp, t]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setSlideIndex(0);
  }, [activeTypeId]);

  const currentIndex = slideIndex >= activeItems.length ? 0 : slideIndex;
  const currentItem = activeItems[currentIndex];
  const currentContent = currentItem?.content;

  useEffect(() => {
    if (activeItems.length <= 1 || isHovered) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % activeItems.length);
    }, 7000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeItems.length, isHovered]);

  const handlePrev = () => {
    if (activeItems.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + activeItems.length) % activeItems.length);
  };

  const handleNext = () => {
    if (activeItems.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % activeItems.length);
  };

  if ((isLoading || picksLoading) && !currentContent) {
    return <div className="dashboard-hero dashboard-hero-skeleton skeleton" aria-hidden="true" />;
  }

  if (!currentContent) return null;

  const typeSlug = CONTENT_TYPE_SLUGS[currentContent.contentTypeId] || 'movie';
  const typeLabel = (() => {
    switch (currentContent.contentTypeId) {
      case 1:
        return t('hero.contentType.movie');
      case 2:
        return t('hero.contentType.tvShow');
      case 3:
        return t('hero.contentType.game');
      case 4:
        return t('hero.contentType.book');
      default:
        return t('hero.contentType.content');
    }
  })();

  const href = `/content/${typeSlug}/${currentContent.id}`;
  const year = getYear(currentContent);
  const runtime = currentContent.runtime ? formatRuntime(currentContent.runtime) : '';
  const badgeLabel = (() => {
    const rawLabel = currentItem?.label?.trim();
    if (
      !rawLabel ||
      rawLabel.toLowerCase().includes('günün') ||
      rawLabel.toLowerCase().includes('haftanın')
    ) {
      return t('hero.defaultBadge');
    }
    return rawLabel;
  })();

  const customHeroImage = currentItem?.imageUrl;
  const hasHorizontalImage = Boolean(customHeroImage || currentContent.backdropUrl);
  const backdropImage = customHeroImage || currentContent.backdropUrl || currentContent.posterUrl;

  return (
    <section
      data-accent={activeCategory.slug}
      className="dashboard-hero group cursor-pointer relative"
      aria-labelledby="dashboard-hero-title"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Background Backdrop */}
      {backdropImage ? (
        <Image
          key={`${currentContent.id}-${backdropImage}`}
          src={backdropImage}
          alt={currentContent.title || ''}
          fill
          priority
          className={`dashboard-hero-backdrop object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-105 ${
            !hasHorizontalImage ? 'blur-2xl scale-125 opacity-35' : 'object-center'
          }`}
          sizes="(max-width: 1024px) 100vw, 1584px"
        />
      ) : (
        <div className="dashboard-hero-fallback" aria-hidden="true" />
      )}
      <div className="dashboard-hero-scrim" aria-hidden="true" />

      {/* Floating crisp poster when no horizontal backdrop exists */}
      {!hasHorizontalImage && currentContent.posterUrl && (
        <div className="hidden sm:block absolute right-10 top-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div className="w-32 h-48 md:w-40 md:h-60 rounded-[var(--r)] overflow-hidden shadow-[var(--menu-edge)] relative">
            <Image
              src={currentContent.posterUrl}
              alt={currentContent.title || ''}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 128px, 160px"
            />
          </div>
        </div>
      )}

      {/* Full-card link */}
      <Link
        href={href as Route}
        className="absolute inset-0 z-10 cursor-pointer rounded-[inherit]"
        aria-label={currentContent.title}
      />

      {/* Top Controls: Connected Segment Control + Showcase Admin */}
      <div className="absolute top-5 left-6 right-6 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="bb-seg">
          {availableCategories.map((cat) => {
            const isActive = cat.id === activeTypeId;
            const hasPicks = (picksByType[cat.id]?.length || 0) > 0;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isActive}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTypeId(cat.id);
                }}
                className="bb-seg__opt !backdrop-blur-md"
              >
                <span>{t(`hero.tabs.${cat.slug}` as any)}</span>
                {hasPicks && !isActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: cat.accent }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {isPrivileged && (
          <Link
            href={'/admin/showcase' as Route}
            onClick={(e) => e.stopPropagation()}
            className="bb-btn bb-btn--sm bb-btn--secondary !bg-[rgba(10,11,13,0.6)] !backdrop-blur-md"
            title={translateUi('vitrin_yonetimi_0b18b00')}
          >
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <span className="hidden sm:inline">{translateUi('vitrin_yonetimi_0b18b00')}</span>
          </Link>
        )}
      </div>

      {/* Main Content Area */}
      <div className="dashboard-hero-content pt-24 pb-8 pointer-events-none relative z-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--on)] backdrop-blur-md mb-3">
            <span className="dashboard-hero-kicker-dot" />
            <span className="text-[12.1px] font-bold tracking-wider uppercase text-[var(--on-in)]">
              {badgeLabel}
            </span>
          </div>

          <p className="tabular text-[14.3px] font-medium text-[var(--fg-2)]">
            {typeLabel}
            {year ? ` · ${year}` : ''}
            {runtime ? ` · ${runtime}` : ''}
          </p>

          <h2
            id="dashboard-hero-title"
            className="mt-2 text-[clamp(28px,3.6vw,52px)] font-extrabold leading-[1.08] tracking-[-0.028em] text-[var(--fg)] transition-colors duration-200 group-hover:text-[var(--on-in)]"
          >
            {currentContent.title}
          </h2>

          {currentContent.description && (
            <p className="mt-3 line-clamp-2 max-w-xl text-[15.4px] leading-[1.5] text-[var(--fg-2)]">
              {currentContent.description}
            </p>
          )}
        </div>
      </div>

      {/* Slide Navigation Controls with Sibling-Push Buttons (Section 6.2) */}
      {activeItems.length > 1 && (
        <div className="absolute bottom-6 right-6 z-20 flex items-center gap-3 pointer-events-auto">
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-[rgba(10,11,13,0.6)] backdrop-blur-md shadow-[var(--hairline)]">
            {activeItems.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIndex(idx);
                }}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === currentIndex
                    ? 'w-7 bg-[var(--accent)]'
                    : 'w-2 bg-white/30 hover:bg-white/60'
                }`}
                aria-label={translateUi('slide_value1_1190a24', { value1: String(idx + 1) })}
              />
            ))}
          </div>

          <div className="bb-push-group">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              className="bb-push-btn !bg-[rgba(10,11,13,0.65)] !backdrop-blur-md"
              aria-label={t('hero.prev')}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="bb-push-btn !bg-[rgba(10,11,13,0.65)] !backdrop-blur-md"
              aria-label={t('hero.next')}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
