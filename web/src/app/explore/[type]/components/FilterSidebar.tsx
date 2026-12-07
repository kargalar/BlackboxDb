'use client';

import { useLocale, useTranslations as useUiTranslations } from 'next-intl';
import { formatLanguageName } from '@/i18n/language-names';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import type { CatalogContentType } from '@/types/unified-content';
import { apolloClient } from '@/lib/apollo-client';
import {
  LIST_GENRES,
  LIST_ACTORS,
  LIST_DIRECTORS,
  LIST_THEMES,
  LIST_MOODS,
  LIST_AGE_RATINGS,
  LIST_LANGUAGES,
  LIST_PLATFORMS,
  LIST_COMPANIES,
  LIST_GAME_MODES,
  LIST_GAME_ENGINES,
  LIST_PERSPECTIVES,
} from '@/services/graphql/admin';
import { Filter, X, Pin, PinOff, ChevronLeft } from 'lucide-react';
import { GenreFilter } from './filters/GenreFilter';
import { ThemeFilter } from './filters/ThemeFilter';
import { MoodFilter } from './filters/MoodFilter';
import { EmotionFilter } from './filters/EmotionFilter';
import { UserTagFilter } from './filters/UserTagFilter';
import {
  UserTaggedPersonFilter,
  formatTaggedPersonLabel,
  type TaggedUserInfo,
} from './filters/UserTaggedPersonFilter';
import { AgeRatingFilter } from './filters/AgeRatingFilter';
import { CONTENT_EMOTIONS } from '@/services/graphql/emotions';
import { useAuth } from '@/contexts/AuthContext';
import { getUserContentLogSuggestions } from '@/services/userContentService';
import { PlatformFilter } from './filters/PlatformFilter';
import { RatingFilter } from './filters/RatingFilter';
import { YearFilter } from './filters/YearFilter';
import { DurationFilter } from './filters/DurationFilter';
import { GameModeFilter } from './filters/GameModeFilter';
import { GameEngineFilter } from './filters/GameEngineFilter';
import { PerspectiveFilter } from './filters/PerspectiveFilter';
import { LanguageFilter } from './filters/LanguageFilter';
import { PersonFilter } from './filters/PersonFilter';
import { CompanyFilter } from './filters/CompanyFilter';

interface PlatformData {
  id: number;
  name: string;
}

interface GenreData {
  id: number;
  name: string;
}

interface PersonData {
  id: number;
  name: string;
}

interface LanguageData {
  id: number;
  name: string;
}

// Filter counts for showing item counts next to each filter option
export interface FilterCounts {
  genres: Record<string, number>;
  themes: Record<string, number>;
  moods: Record<string, number>;
  emotions?: Record<string, number>;
  userTags?: Record<string, number>;
  userTaggedPeople?: Record<string, number>;
  ageRatings: Record<string, number>;
  languages: Record<string, number>;
  publicationLanguages: Record<string, number>;
  platforms: Record<string, number>;
  actors: Record<number | string, number>;
  directors: Record<number | string, number>;
  companies: Record<number | string, number>;
  gameModes: Record<string, number>;
  gameEngines?: Record<string, number>;
  perspectives: Record<string, number>;
}

interface FilterSidebarProps {
  contentType: CatalogContentType;
  contentTypeId?: number;
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  filterCounts?: FilterCounts;
}

export type FilterMode = 'passive' | 'show' | 'hide';

export interface FilterState {
  genres: string[];
  themes?: string[];
  moods?: string[];
  emotions?: string[];
  userTags?: string[];
  userTaggedPeople?: string[];
  ageRatings?: string[];
  platforms?: string[];
  rating: { min: number | ''; max: number | '' };
  year: { min: number | ''; max: number | '' };
  duration: { min: number | ''; max: number | '' };
  actors?: (number | string)[];
  directors?: (number | string)[];
  companies?: (number | string)[];
  gameModes?: string[];
  gameEngines?: string[];
  perspectives?: string[];
  language?: string[];
  publicationLanguage?: string[];
  // Hide switches
  hideWatched?: FilterMode;
  hideWatchlist?: FilterMode;
  hideContinuing?: FilterMode;
  hideFavorites?: FilterMode;
  hideAbandoned?: FilterMode;
  hideInAnyList?: FilterMode;
  hasAwards?: boolean;
}

type ListFilterKey =
  | 'genres' | 'themes' | 'moods' | 'emotions' | 'userTags' | 'userTaggedPeople'
  | 'ageRatings' | 'platforms'
  | 'actors' | 'directors' | 'companies' | 'gameModes' | 'gameEngines'
  | 'perspectives' | 'language' | 'publicationLanguage';

const FILTER_SIDEBAR_PINNED_STORAGE_KEY = 'explore-filter-sidebar-pinned';
const CONTENT_TYPE_IDS: Partial<Record<FilterSidebarProps['contentType'], number>> = {
  movie: 1,
  tv: 2,
  game: 3,
  book: 4,
};

const EMPTY_RESULT = Promise.resolve({ data: undefined as any });

export function FilterSidebar({
  contentType,
  contentTypeId = CONTENT_TYPE_IDS[contentType],
  filters,
  onFilterChange,
  filterCounts,
}: FilterSidebarProps) {
  const translateUi = useUiTranslations('Ui');
  const locale = useLocale();
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hasInitializedPinnedState, setHasInitializedPinnedState] = useState(false);
  const [transitionsEnabled, setTransitionsEnabled] = useState(false);
  const t = useTranslations('Explore.FilterSidebar');
  const tEmotions = useTranslations('EmotionReactions');
  const { user } = useAuth();
  const [taggedUsersMap, setTaggedUsersMap] = useState<Record<string, TaggedUserInfo>>({});

  const [isExpanded, setIsExpanded] = useState({
    genre: true,
    themes: false,
    moods: false,
    emotions: true,
    userTags: false,
    userTaggedPeople: false,
    ageRatings: false,
    platforms: false,
    rating: true,
    year: true,
    duration: true,
    gameModes: false,
    gameEngines: false,
    perspectives: false,
    actors: false,
    directors: false,
    companies: false,
    language: true,
    publicationLanguage: false,
  });

  // Database data
  const [genres, setGenres] = useState<GenreData[]>([]);
  const [themes, setThemes] = useState<GenreData[]>([]);
  const [moods, setMoods] = useState<GenreData[]>([]);
  const [ageRatings, setAgeRatings] = useState<GenreData[]>([]);
  const [platforms, setPlatforms] = useState<PlatformData[]>([]);
  const [actors, setActors] = useState<PersonData[]>([]);
  const [directors, setDirectors] = useState<PersonData[]>([]);
  const [companies, setCompanies] = useState<{ id: number; name: string }[]>([]);
  const [languages, setLanguages] = useState<LanguageData[]>([]);
  const [gameModesList, setGameModesList] = useState<GenreData[]>([]);
  const [gameEnginesList, setGameEnginesList] = useState<GenreData[]>([]);
  const [perspectivesList, setPerspectivesList] = useState<GenreData[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    let frameId: number | null = null;

    try {
      const savedPinnedState = localStorage.getItem(FILTER_SIDEBAR_PINNED_STORAGE_KEY);
      if (savedPinnedState !== null) {
        setIsPinned(savedPinnedState === 'true');
      }
    } catch (error) {
      console.error('[FilterSidebar] Failed to restore pinned state:', error);
    } finally {
      setHasInitializedPinnedState(true);
      frameId = window.requestAnimationFrame(() => {
        setTransitionsEnabled(true);
      });
    }

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, []);

  useEffect(() => {
    if (!hasInitializedPinnedState) return;

    try {
      localStorage.setItem(FILTER_SIDEBAR_PINNED_STORAGE_KEY, String(isPinned));
    } catch (error) {
      console.error('[FilterSidebar] Failed to persist pinned state:', error);
    }
  }, [hasInitializedPinnedState, isPinned]);

  // Load filter data from database
  useEffect(() => {
    let cancelled = false;

    const fetchFilterData = async () => {
      try {
        setLoadingData(true);

        const isGame = contentType === 'game';
        const needsPeople =
          contentType === 'movie' || contentType === 'tv' ||
          contentType === 'theater' || contentType === 'concert';
        const needsDirectors =
          contentType === 'movie' || contentType === 'tv' || contentType === 'theater';

        const [
          genresData,
          themesData,
          moodsData,
          ageRatingsData,
          platformsData,
          actorsData,
          directorsData,
          languagesData,
          companiesData,
          gameModesData,
          gameEnginesData,
          perspectivesData,
        ] = await Promise.all([
          apolloClient.query<{ listGenres: GenreData[] }>({
            query: LIST_GENRES,
            variables: { contentTypeId, limit: 1000 },
            fetchPolicy: 'network-only',
          }),
          apolloClient.query<{ listThemes: GenreData[] }>({
            query: LIST_THEMES,
            variables: { contentTypeId, limit: 1000 },
            fetchPolicy: 'network-only',
          }),
          apolloClient.query<{ listMoods: GenreData[] }>({
            query: LIST_MOODS,
            variables: { contentTypeId, limit: 1000 },
            fetchPolicy: 'network-only',
          }),
          apolloClient.query<{ listAgeRatings: GenreData[] }>({
            query: LIST_AGE_RATINGS,
            variables: { limit: 1000 },
          }),
          isGame
            ? apolloClient.query<{ listPlatforms: PlatformData[] }>({
                query: LIST_PLATFORMS,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
          needsPeople
            ? apolloClient.query<{ listActors: PersonData[] }>({
                query: LIST_ACTORS,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
          needsDirectors
            ? apolloClient.query<{ listDirectors: PersonData[] }>({
                query: LIST_DIRECTORS,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
          apolloClient.query<{ listLanguages: LanguageData[] }>({
            query: LIST_LANGUAGES,
            variables: { limit: 1000 },
          }),
          apolloClient.query<{ listCompanies: { id: number; name: string }[] }>({
            query: LIST_COMPANIES,
            variables: { limit: 1000, contentTypeId },
            fetchPolicy: 'network-only',
          }),
          isGame
            ? apolloClient.query<{ listGameModes: GenreData[] }>({
                query: LIST_GAME_MODES,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
          isGame
            ? apolloClient.query<{ listGameEngines: GenreData[] }>({
                query: LIST_GAME_ENGINES,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
          isGame
            ? apolloClient.query<{ listPerspectives: GenreData[] }>({
                query: LIST_PERSPECTIVES,
                variables: { limit: 1000 },
              })
            : EMPTY_RESULT,
        ]);

        if (cancelled) return;

        setGenres(genresData.data?.listGenres || []);
        setThemes(themesData.data?.listThemes || []);
        setMoods(moodsData.data?.listMoods || []);
        setAgeRatings(ageRatingsData.data?.listAgeRatings || []);
        setPlatforms(platformsData.data?.listPlatforms || []);
        setActors(actorsData.data?.listActors || []);
        setDirectors(directorsData.data?.listDirectors || []);
        setLanguages(languagesData.data?.listLanguages || []);
        setCompanies(companiesData.data?.listCompanies || []);
        setGameModesList(gameModesData.data?.listGameModes || []);
        setGameEnginesList(gameEnginesData.data?.listGameEngines || []);
        setPerspectivesList(perspectivesData.data?.listPerspectives || []);
      } catch (error) {
        if (!cancelled) {
          console.error('[FilterSidebar] Error loading filter data:', error);
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };

    fetchFilterData();
    return () => {
      cancelled = true;
    };
  }, [contentTypeId, contentType]);

  useEffect(() => {
    if (!user?.id) {
      setTaggedUsersMap({});
      return;
    }

    let cancelled = false;
    getUserContentLogSuggestions()
      .then((suggestions) => {
        if (cancelled || !suggestions?.taggedUsers) return;
        const map: Record<string, TaggedUserInfo> = {};
        for (const taggedUser of suggestions.taggedUsers) {
          if (taggedUser?.id && taggedUser?.username) {
            map[taggedUser.id] = {
              id: taggedUser.id,
              username: taggedUser.username,
              picturePath: taggedUser.picturePath,
            };
          }
        }
        setTaggedUsersMap(map);
      })
      .catch(() => {
        // Keep empty map if suggestions fail to load.
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const toggleIn = (key: ListFilterKey, value: string | number) => {
    const current = (filters[key] ?? []) as Array<string | number>;
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    onFilterChange({ ...filters, [key]: next });
  };

  const clearKey = (key: ListFilterKey) => onFilterChange({ ...filters, [key]: [] });

  const handleGenreToggle = (genreId: string) => toggleIn('genres', genreId);

  const handleRatingChange = useCallback(
    (min: number | '', max: number | '') => {
      onFilterChange({ ...filters, rating: { min, max } });
    },
    [filters, onFilterChange]
  );

  const handleYearChange = useCallback(
    (min: number | '', max: number | '') => {
      onFilterChange({ ...filters, year: { min, max } });
    },
    [filters, onFilterChange]
  );

  const handleActorToggle = (id: number | string) => toggleIn('actors', id);
  const handleDirectorToggle = (id: number | string) => toggleIn('directors', id);
  const handleCompanyToggle = (id: number | string) => toggleIn('companies', id);
  const handleThemeToggle = (id: string) => toggleIn('themes', id);
  const handleMoodToggle = (id: string) => toggleIn('moods', id);
  const handleEmotionToggle = (id: string) => toggleIn('emotions', id);
  const handleUserTagToggle = (tag: string) => toggleIn('userTags', tag);
  const handleUserTaggedPersonToggle = (personKey: string) => toggleIn('userTaggedPeople', personKey);
  const handleGameModeToggle = (id: string) => toggleIn('gameModes', id);
  const handleGameEngineToggle = (id: string) => toggleIn('gameEngines', id);
  const handlePerspectiveToggle = (id: string) => toggleIn('perspectives', id);
  const handleAgeRatingToggle = (id: string) => toggleIn('ageRatings', id);
  const handlePlatformToggle = (id: string) => toggleIn('platforms', id);

  const selectAllGenres = () => {
    const allGenreIds = genres.map((g) => g.id.toString());
    const newFilters = { ...filters, genres: allGenreIds };
    onFilterChange(newFilters);
  };

  // "Other" (null filter) - special ID for items with null values
  const OTHER_FILTER_ID = '__other__';
  const durationDefaultMax = contentType === 'game' ? 10000 : contentType === 'book' ? 1000 : 500;
  const durationStep = contentType === 'game' ? 60 : contentType === 'book' ? 25 : 10;
  const durationTitle =
    contentType === 'game'
      ? t('duration.avgGame')
      : contentType === 'book'
        ? t('duration.pages')
        : contentType === 'tv'
          ? t('duration.avgEpisode')
          : t('duration.runtime');
  const durationChipLabel =
    contentType === 'game'
      ? t('duration.avgGameChip')
      : contentType === 'book'
        ? t('duration.pagesChip')
        : contentType === 'tv'
          ? t('duration.avgEpisodeChip')
          : t('duration.runtimeChip');
  const durationUnit = contentType === 'book' ? t('duration.unitPage') : t('duration.unitMin');

  const handleClearFilters = () => {
    const clearedFilters: FilterState = {
      genres: [],
      themes: [],
      moods: [],
      emotions: [],
      userTags: [],
      userTaggedPeople: [],
      ageRatings: [],
      platforms: [],
      rating: { min: 0, max: 10 },
      year: { min: 1900, max: new Date().getFullYear() },
      duration: { min: '' as number | '', max: '' as number | '' },
      gameModes: [],
      gameEngines: [],
      perspectives: [],
      actors: [],
      directors: [],
      companies: [],
      language: [],
      publicationLanguage: [],
      hasAwards: undefined,
      hideWatched: 'passive',
      hideWatchlist: 'passive',
      hideContinuing: 'passive',
      hideFavorites: 'passive',
      hideAbandoned: 'passive',
      hideInAnyList: 'passive',
    };
    onFilterChange(clearedFilters);
  };

  const handleDurationChange = useCallback(
    (min: number | '', max: number | '') => {
      onFilterChange({ ...filters, duration: { min, max } });
    },
    [filters, onFilterChange]
  );

  // Scroll handler for rating inputs
  const handleRatingScroll = useCallback(
    (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      const currentValue = isMin
        ? filters.rating.min === ''
          ? 0
          : filters.rating.min
        : filters.rating.max === ''
          ? 10
          : filters.rating.max;
      const newValue = Math.max(0, Math.min(10, currentValue + delta));

      if (isMin) {
        handleRatingChange(newValue, filters.rating.max);
      } else {
        handleRatingChange(filters.rating.min, newValue);
      }
    },
    [filters.rating, handleRatingChange]
  );

  // Scroll handler for year inputs
  const handleYearScroll = useCallback(
    (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      const maxYear = new Date().getFullYear();
      const currentValue = isMin
        ? filters.year.min === ''
          ? 1900
          : filters.year.min
        : filters.year.max === ''
          ? maxYear
          : filters.year.max;
      const newValue = Math.max(1900, Math.min(maxYear, currentValue + delta));

      if (isMin) {
        handleYearChange(newValue, filters.year.max);
      } else {
        handleYearChange(filters.year.min, newValue);
      }
    },
    [filters.year, handleYearChange]
  );

  // Scroll handler for duration inputs
  const handleDurationScroll = useCallback(
    (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? durationStep : -durationStep;
      const currentValue = isMin
        ? filters.duration.min === ''
          ? 0
          : filters.duration.min
        : filters.duration.max === ''
          ? durationDefaultMax
          : filters.duration.max;
      const newValue = Math.max(0, currentValue + delta);

      if (isMin) {
        handleDurationChange(newValue, filters.duration.max);
      } else {
        handleDurationChange(filters.duration.min, newValue);
      }
    },
    [filters.duration, durationDefaultMax, durationStep, handleDurationChange]
  );

  const clearDuration = () => {
    const newFilters = { ...filters, duration: { min: '' as number | '', max: '' as number | '' } };
    onFilterChange(newFilters);
  };

  const toggleSection = (section: keyof typeof isExpanded) => {
    setIsExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const currentYear = new Date().getFullYear();
  const minRating = filters.rating.min === '' ? 0 : filters.rating.min;
  const maxRating = filters.rating.max === '' ? 10 : filters.rating.max;
  const minYear = filters.year.min === '' ? 1900 : filters.year.min;
  const maxYearFilter = filters.year.max === '' ? currentYear : filters.year.max;
  const minDuration = filters.duration?.min ?? '';
  const maxDuration = filters.duration?.max ?? '';
  const minDurationVal = minDuration === '' ? 0 : minDuration;
  const maxDurationVal = maxDuration === '' ? durationDefaultMax : maxDuration;

  const isRatingFiltered = minRating > 0 || maxRating < 10;
  const isYearFiltered = minYear > 1900 || maxYearFilter < currentYear;
  const isDurationFiltered = minDurationVal > 0 || maxDuration !== '';
  const isLanguageFiltered = (filters.language?.length || 0) > 0;
  const isPublicationLanguageFiltered = (filters.publicationLanguage?.length || 0) > 0;
  const isPlatformFiltered = (filters.platforms?.length || 0) > 0;

  const activeFiltersCount =
    (filters.genres.length || 0) +
    (filters.themes?.length || 0) +
    (filters.moods?.length || 0) +
    (filters.emotions?.length || 0) +
    (filters.userTags?.length || 0) +
    (filters.userTaggedPeople?.length || 0) +
    (filters.ageRatings?.length || 0) +
    (filters.platforms?.length || 0) +
    (filters.actors?.length || 0) +
    (filters.directors?.length || 0) +
    (filters.companies?.length || 0) +
    (isRatingFiltered ? 1 : 0) +
    (isYearFiltered ? 1 : 0) +
    (isDurationFiltered ? 1 : 0) +
    (filters.gameModes?.length || 0) +
    (filters.gameEngines?.length || 0) +
    (filters.perspectives?.length || 0) +
    (isLanguageFiltered ? 1 : 0) +
    (isPublicationLanguageFiltered ? 1 : 0);

  // Clear individual filter functions
  const clearGenres = () => clearKey('genres');
  const clearThemes = () => clearKey('themes');
  const clearMoods = () => clearKey('moods');
  const clearEmotions = () => clearKey('emotions');
  const clearUserTags = () => clearKey('userTags');
  const clearUserTaggedPeople = () => clearKey('userTaggedPeople');
  const clearAgeRatings = () => clearKey('ageRatings');
  const clearPlatforms = () => clearKey('platforms');
  const clearActors = () => clearKey('actors');
  const clearDirectors = () => clearKey('directors');
  const clearCompanies = () => clearKey('companies');
  const clearLanguage = () => clearKey('language');
  const clearPublicationLanguage = () => clearKey('publicationLanguage');
  const clearGameModes = () => clearKey('gameModes');
  const clearGameEngines = () => clearKey('gameEngines');
  const clearPerspectives = () => clearKey('perspectives');

  const clearRating = () => onFilterChange({ ...filters, rating: { min: 0, max: 10 } });

  const clearYear = () =>
    onFilterChange({ ...filters, year: { min: 1900, max: new Date().getFullYear() } });

  const getNameById = (
    list: Array<{ id: number; name: string }>,
    id: string | number,
    otherLabel: string
  ) => {
    if (id === OTHER_FILTER_ID) return otherLabel;
    const found = list.find((item) => item.id === Number(id));
    return found?.name || String(id);
  };

  const activeFilterChips: Array<{ key: string; label: string; onRemove: () => void }> = [];

  filters.genres.forEach((id) => {
    activeFilterChips.push({
      key: `genre-${id}`,
      label: `${t('labels.genre')}: ${getNameById(genres, id, t('other'))}`,
      onRemove: () => handleGenreToggle(id),
    });
  });

  (filters.themes || []).forEach((id) => {
    activeFilterChips.push({
      key: `theme-${id}`,
      label: `${t('labels.theme')}: ${getNameById(themes, id, t('other'))}`,
      onRemove: () => handleThemeToggle(id),
    });
  });

  (filters.moods || []).forEach((id) => {
    activeFilterChips.push({
      key: `mood-${id}`,
      label: `${t('labels.mood')}: ${getNameById(moods, id, t('other'))}`,
      onRemove: () => handleMoodToggle(id),
    });
  });

  (filters.emotions || []).forEach((id) => {
    const meta = CONTENT_EMOTIONS.find((item) => item.id === id);
    const emotionLabel = meta ? `${meta.emoji} ${tEmotions(`emotions.${meta.id}`)}` : id;
    activeFilterChips.push({
      key: `emotion-${id}`,
      label: `${t('labels.emotion')}: ${emotionLabel}`,
      onRemove: () => handleEmotionToggle(id),
    });
  });

  (filters.userTags || []).forEach((tag) => {
    activeFilterChips.push({
      key: `userTag-${tag}`,
      label: `${t('labels.userTag')}: ${tag}`,
      onRemove: () => handleUserTagToggle(tag),
    });
  });

  (filters.userTaggedPeople || []).forEach((personKey) => {
    activeFilterChips.push({
      key: `userTaggedPerson-${personKey}`,
      label: `${t('labels.userTaggedPerson')}: ${formatTaggedPersonLabel(personKey, taggedUsersMap)}`,
      onRemove: () => handleUserTaggedPersonToggle(personKey),
    });
  });

  (filters.ageRatings || []).forEach((id) => {
    activeFilterChips.push({
      key: `age-${id}`,
      label: `${t('labels.ageRating')}: ${getNameById(ageRatings, id, t('other'))}`,
      onRemove: () => handleAgeRatingToggle(id),
    });
  });

  (filters.platforms || []).forEach((id) => {
    activeFilterChips.push({
      key: `platform-${id}`,
      label: `${t('labels.platform')}: ${getNameById(platforms, id, t('other'))}`,
      onRemove: () => handlePlatformToggle(id),
    });
  });

  (filters.actors || []).forEach((id) => {
    activeFilterChips.push({
      key: `actor-${id}`,
      label: `${t('labels.actor')}: ${getNameById(actors, id, t('other'))}`,
      onRemove: () => handleActorToggle(id),
    });
  });

  (filters.directors || []).forEach((id) => {
    activeFilterChips.push({
      key: `director-${id}`,
      label: `${t('labels.director')}: ${getNameById(directors, id, t('other'))}`,
      onRemove: () => handleDirectorToggle(id),
    });
  });

  (filters.companies || []).forEach((id) => {
    activeFilterChips.push({
      key: `company-${id}`,
      label: `${t('labels.company')}: ${getNameById(companies, id, t('other'))}`,
      onRemove: () => handleCompanyToggle(id),
    });
  });

  (filters.gameModes || []).forEach((id) => {
    activeFilterChips.push({
      key: `gamemode-${id}`,
      label: `${t('labels.gameMode')}: ${getNameById(gameModesList, id, t('other'))}`,
      onRemove: () => handleGameModeToggle(id),
    });
  });

  (filters.gameEngines || []).forEach((id) => {
    activeFilterChips.push({
      key: `gameengine-${id}`,
      label: `${t('labels.gameEngine') || 'Oyun Motoru'}: ${getNameById(gameEnginesList, id, t('other'))}`,
      onRemove: () => handleGameEngineToggle(id),
    });
  });

  (filters.perspectives || []).forEach((id) => {
    activeFilterChips.push({
      key: `perspective-${id}`,
      label: `${t('labels.perspective')}: ${getNameById(perspectivesList, id, t('other'))}`,
      onRemove: () => handlePerspectiveToggle(id),
    });
  });

  (filters.language || []).forEach((lang) => {
    activeFilterChips.push({
      key: `original-lang-${lang}`,
      label: `${contentType === 'book' ? t('labels.originalLanguage') : t('labels.language')}: ${lang === OTHER_FILTER_ID ? t('other') : formatLanguageName(lang, locale)}`,
      onRemove: () => toggleIn('language', lang),
    });
  });

  (filters.publicationLanguage || []).forEach((lang) => {
    activeFilterChips.push({
      key: `publication-lang-${lang}`,
      label: `${t('labels.publicationLanguage')}: ${lang === OTHER_FILTER_ID ? t('other') : formatLanguageName(lang, locale)}`,
      onRemove: () => toggleIn('publicationLanguage', lang),
    });
  });

  if (filters.hasAwards) {
    activeFilterChips.push({
      key: 'has-awards',
      label: `🏆 ${translateUi('sadece_odulluler_0678c71')}`,
      onRemove: () => {
        const newFilters = { ...filters, hasAwards: undefined };
        onFilterChange(newFilters);
      },
    });
  }

  if (isRatingFiltered) {
    activeFilterChips.push({
      key: 'rating-range',
      label: `${t('labels.rating')}: ${minRating.toFixed(1)} - ${maxRating.toFixed(1)}`,
      onRemove: clearRating,
    });
  }

  if (isYearFiltered) {
    activeFilterChips.push({
      key: 'year-range',
      label: `${t('labels.year')}: ${minYear} - ${maxYearFilter}`,
      onRemove: clearYear,
    });
  }

  if (isDurationFiltered) {
    activeFilterChips.push({
      key: 'duration-range',
      label: `${durationChipLabel}: ${minDurationVal} - ${maxDuration === '' ? t('duration.noLimit') : `${maxDurationVal} ${durationUnit}`}`,
      onRemove: clearDuration,
    });
  }

  const isVisible = isPinned || isHovered;
  const transitionClass = transitionsEnabled ? 'transition-all duration-300' : 'transition-none';

  return (
    <div
      className={`relative ${transitionClass} z-20 ${isPinned ? 'w-80' : 'w-12'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`absolute top-0 right-0 h-full ${transitionClass} bg-zinc-950/95 backdrop-blur-xl border-l border-zinc-800 overflow-hidden flex flex-col ${
          isVisible
            ? 'w-80 opacity-100 shadow-2xl'
            : 'w-12 opacity-80 cursor-pointer hover:bg-zinc-900'
        }`}
      >
        {!isVisible ? (
          <div className="flex flex-col items-center py-6 gap-6 h-full text-white/50 hover:text-white/90">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/5">
              <Filter className="w-4 h-4" />
            </div>
            {activeFiltersCount > 0 && (
              <span className="bg-violet-500 text-white text-xs font-bold px-2 py-0.5 rounded-full absolute top-3 right-1">
                {activeFiltersCount}
              </span>
            )}
            <div
              className="flex flex-col items-center gap-2 mt-4 opacity-50"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              <span className="tracking-widest uppercase text-xs font-semibold">{t('title')}</span>
            </div>
          </div>
        ) : (
          <div className="p-5 h-full overflow-y-auto w-80">
            {/* Header */}
            <div className="sticky -top-5 z-10 -mx-5 -mt-5 mb-4 flex items-center justify-between bg-zinc-950/95 px-5 py-4 backdrop-blur-xl border-b border-zinc-800/60">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-violet-500 rounded-lg flex items-center justify-center">
                  <Filter className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-xl font-bold gradient-text">{t('title')}</h2>
                {activeFiltersCount > 0 && (
                  <span className="bg-violet-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {activeFiltersCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <button
                    onClick={handleClearFilters}
                    className="flex items-center gap-1 text-sm text-white/50 hover:text-white transition-colors bg-white/5 hover:bg-white/10 px-2 py-1 rounded-lg"
                    title={t('clearAll')}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => setIsPinned(!isPinned)}
                  className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
                    isPinned
                      ? 'bg-violet-500/20 text-violet-400'
                      : 'bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
                  }`}
                  title={isPinned ? t('unpin') : t('pin')}
                >
                  {isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Active Filters Badge */}
            {activeFilterChips.length > 0 && (
              <div className="mb-4 px-3 py-2 bg-violet-500/20 border border-violet-500/30 rounded-xl">
                <div className="text-sm text-white/80 mb-2">
                  <span className="font-bold text-violet-400">{activeFiltersCount}</span>{' '}
                  {t('activeFilters')}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                  {activeFilterChips.map((chip) => (
                    <span
                      key={chip.key}
                      className="inline-flex items-center gap-1 text-xs bg-white/10 text-white/90 px-2 py-1 rounded-md"
                    >
                      <span>{chip.label}</span>
                      <button
                        type="button"
                        onClick={chip.onRemove}
                        className="text-white/60 hover:text-white transition-colors"
                        title={t('removeFilter')}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {loadingData ? (
              <div className="flex flex-col items-center justify-center py-8 gap-3">
                <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-white/40">{t('loading')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <GenreFilter
                  genres={genres}
                  selectedGenres={filters.genres}
                  isExpanded={isExpanded.genre}
                  onToggleSection={() => toggleSection('genre')}
                  onToggleGenre={handleGenreToggle}
                  onSelectAll={selectAllGenres}
                  onClear={clearGenres}
                  filterCounts={filterCounts?.genres}
                  otherFilterId={OTHER_FILTER_ID}
                  contentTypeId={contentTypeId}
                />

                <ThemeFilter
                  themes={themes}
                  selectedThemes={filters.themes || []}
                  isExpanded={isExpanded.themes}
                  onToggleSection={() => toggleSection('themes')}
                  onToggleTheme={handleThemeToggle}
                  onClear={clearThemes}
                  filterCounts={filterCounts?.themes}
                  otherFilterId={OTHER_FILTER_ID}
                  contentTypeId={contentTypeId}
                />

                <MoodFilter
                  moods={moods}
                  selectedMoods={filters.moods || []}
                  isExpanded={isExpanded.moods}
                  onToggleSection={() => toggleSection('moods')}
                  onToggleMood={handleMoodToggle}
                  onClear={clearMoods}
                  filterCounts={filterCounts?.moods}
                  otherFilterId={OTHER_FILTER_ID}
                  contentTypeId={contentTypeId}
                />

                <EmotionFilter
                  selectedEmotions={filters.emotions || []}
                  isExpanded={isExpanded.emotions}
                  onToggleSection={() => toggleSection('emotions')}
                  onToggleEmotion={handleEmotionToggle}
                  onClear={clearEmotions}
                  filterCounts={filterCounts?.emotions}
                />

                {user && (
                  <>
                    <UserTagFilter
                      selectedTags={filters.userTags || []}
                      isExpanded={isExpanded.userTags}
                      onToggleSection={() => toggleSection('userTags')}
                      onToggleTag={handleUserTagToggle}
                      onClear={clearUserTags}
                      filterCounts={filterCounts?.userTags}
                    />

                    <UserTaggedPersonFilter
                      selectedPeople={filters.userTaggedPeople || []}
                      taggedUsersMap={taggedUsersMap}
                      isExpanded={isExpanded.userTaggedPeople}
                      onToggleSection={() => toggleSection('userTaggedPeople')}
                      onTogglePerson={handleUserTaggedPersonToggle}
                      onClear={clearUserTaggedPeople}
                      filterCounts={filterCounts?.userTaggedPeople}
                    />
                  </>
                )}

                <AgeRatingFilter
                  ageRatings={ageRatings}
                  selectedAgeRatings={filters.ageRatings || []}
                  isExpanded={isExpanded.ageRatings}
                  onToggleSection={() => toggleSection('ageRatings')}
                  onToggleAgeRating={handleAgeRatingToggle}
                  onClear={clearAgeRatings}
                  filterCounts={filterCounts?.ageRatings}
                  otherFilterId={OTHER_FILTER_ID}
                />

                {contentType === 'game' && (
                  <PlatformFilter
                    platforms={platforms}
                    selectedPlatforms={filters.platforms || []}
                    isExpanded={isExpanded.platforms}
                    onToggleSection={() => toggleSection('platforms')}
                    onTogglePlatform={handlePlatformToggle}
                    onClear={clearPlatforms}
                    filterCounts={filterCounts?.platforms}
                  />
                )}

                <div className="px-1 py-2">
                  <label className="flex items-center justify-between cursor-pointer group p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors border border-white/10">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">🏆</span>
                      <span className="text-sm font-medium text-white/90 group-hover:text-white transition-colors">
                        {translateUi("sadece_odulluler_0678c71")}
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={filters.hasAwards === true}
                        onChange={(e) =>
                          onFilterChange({
                            ...filters,
                            hasAwards: e.target.checked ? true : undefined,
                          })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-white/10 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-violet-500/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-violet-500"></div>
                    </div>
                  </label>
                </div>

                <RatingFilter
                  rating={filters.rating}
                  isExpanded={isExpanded.rating}
                  onToggleSection={() => toggleSection('rating')}
                  onChange={handleRatingChange}
                  onScroll={handleRatingScroll}
                  onClear={clearRating}
                />

                <YearFilter
                  year={filters.year}
                  isExpanded={isExpanded.year}
                  onToggleSection={() => toggleSection('year')}
                  onChange={handleYearChange}
                  onScroll={handleYearScroll}
                  onClear={clearYear}
                />

                <DurationFilter
                  duration={filters.duration}
                  isExpanded={isExpanded.duration}
                  title={durationTitle}
                  defaultMax={durationDefaultMax}
                  emptyMaxLabel={t('duration.noLimit')}
                  unitLabel={durationUnit}
                  onToggleSection={() => toggleSection('duration')}
                  onChange={handleDurationChange}
                  onScroll={handleDurationScroll}
                  onClear={clearDuration}
                />

                {contentType === 'game' && (
                  <GameModeFilter
                    gameModes={gameModesList}
                    selectedGameModes={filters.gameModes || []}
                    isExpanded={isExpanded.gameModes}
                    onToggleSection={() => toggleSection('gameModes')}
                    onToggleGameMode={handleGameModeToggle}
                    onClear={clearGameModes}
                    filterCounts={filterCounts?.gameModes}
                    otherFilterId={OTHER_FILTER_ID}
                  />
                )}

                {contentType === 'game' && (
                  <GameEngineFilter
                    gameEngines={gameEnginesList}
                    selectedGameEngines={filters.gameEngines || []}
                    isExpanded={isExpanded.gameEngines}
                    onToggleSection={() => toggleSection('gameEngines')}
                    onToggleGameEngine={handleGameEngineToggle}
                    onClear={clearGameEngines}
                    filterCounts={filterCounts?.gameEngines}
                    otherFilterId={OTHER_FILTER_ID}
                  />
                )}

                {contentType === 'game' && (
                  <PerspectiveFilter
                    perspectives={perspectivesList}
                    selectedPerspectives={filters.perspectives || []}
                    isExpanded={isExpanded.perspectives}
                    onToggleSection={() => toggleSection('perspectives')}
                    onTogglePerspective={handlePerspectiveToggle}
                    onClear={clearPerspectives}
                    filterCounts={filterCounts?.perspectives}
                    otherFilterId={OTHER_FILTER_ID}
                  />
                )}

                {(contentType === 'movie' ||
                  contentType === 'tv' ||
                  contentType === 'theater' ||
                  contentType === 'concert') && (
                  <PersonFilter
                    title={
                      contentType === 'concert' ? t('labels.performer') : t('labels.actor')
                    }
                    type="actor"
                    persons={actors}
                    selectedPersons={filters.actors || []}
                    isExpanded={isExpanded.actors}
                    onToggleSection={() => toggleSection('actors')}
                    onTogglePerson={handleActorToggle}
                    onClear={clearActors}
                    filterCounts={filterCounts?.actors}
                    otherFilterId={OTHER_FILTER_ID}
                  />
                )}

                {(contentType === 'movie' ||
                  contentType === 'tv' ||
                  contentType === 'theater') && (
                  <PersonFilter
                    title={t('labels.director')}
                    type="director"
                    persons={directors}
                    selectedPersons={filters.directors || []}
                    isExpanded={isExpanded.directors}
                    onToggleSection={() => toggleSection('directors')}
                    onTogglePerson={handleDirectorToggle}
                    onClear={clearDirectors}
                    filterCounts={filterCounts?.directors}
                    otherFilterId={OTHER_FILTER_ID}
                  />
                )}

                <CompanyFilter
                  companies={companies}
                  selectedCompanies={filters.companies || []}
                  isExpanded={isExpanded.companies}
                  onToggleSection={() => toggleSection('companies')}
                  onToggleCompany={handleCompanyToggle}
                  onClear={clearCompanies}
                  filterCounts={filterCounts?.companies}
                  otherFilterId={OTHER_FILTER_ID}
                  contentTypeId={contentTypeId}
                />

                <LanguageFilter
                  languages={languages}
                  selectedLanguages={filters.language || []}
                  isExpanded={isExpanded.language}
                  onToggleSection={() => toggleSection('language')}
                  onToggleLanguage={(langName) => toggleIn('language', langName)}
                  onClear={clearLanguage}
                  filterCounts={filterCounts?.languages}
                  otherFilterId={OTHER_FILTER_ID}
                  title={
                    contentType === 'book' ? t('labels.originalLanguage') : t('labels.language')
                  }
                  placeholder={
                    contentType === 'book'
                      ? t('placeholders.originalLanguage')
                      : t('placeholders.language')
                  }
                  otherLabel={
                    contentType === 'book'
                      ? t('otherLabels.noOriginalLanguage')
                      : t('otherLabels.noLanguage')
                  }
                />

                {contentType === 'book' && (
                  <LanguageFilter
                    languages={languages}
                    selectedLanguages={filters.publicationLanguage || []}
                    isExpanded={isExpanded.publicationLanguage}
                    onToggleSection={() => toggleSection('publicationLanguage')}
                    onToggleLanguage={(langName) => toggleIn('publicationLanguage', langName)}
                    onClear={clearPublicationLanguage}
                    filterCounts={filterCounts?.publicationLanguages}
                    otherFilterId={OTHER_FILTER_ID}
                    title={t('labels.publicationLanguage')}
                    placeholder={t('placeholders.publicationLanguage')}
                    otherLabel={t('otherLabels.noPublicationLanguage')}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
