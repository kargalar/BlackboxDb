import type { Route } from 'next';
import type { CatalogContentType } from '@/types/unified-content';

const SLUG_SET = new Set<string>([
  'movie',
  'tv',
  'game',
  'book',
  'board-game',
  'music',
  'concert',
  'theater',
]);

const ID_TO_SLUG: Record<number, CatalogContentType> = {
  1: 'movie',
  2: 'tv',
  3: 'game',
  4: 'book',
  5: 'music',
};

export function resolveProfileContentTypeSlug(input?: {
  slug?: string | null;
  name?: string | null;
  id?: number | null;
  contentId?: string | null;
}): CatalogContentType | null {
  if (!input) return null;

  const slug = input.slug?.trim().toLowerCase();
  if (slug && SLUG_SET.has(slug)) {
    return slug as CatalogContentType;
  }

  const name = input.name?.trim().toLowerCase().replace(/\s+/g, '-');
  if (name && SLUG_SET.has(name)) {
    return name as CatalogContentType;
  }

  if (typeof input.id === 'number' && ID_TO_SLUG[input.id]) {
    return ID_TO_SLUG[input.id];
  }

  if (input.contentId) {
    const typeFromId = parseInt(input.contentId.split('-')[0], 10);
    if (ID_TO_SLUG[typeFromId]) {
      return ID_TO_SLUG[typeFromId];
    }
  }

  return null;
}

export function getProfileContentTypeLabel(
  contentTypeId?: number,
  contentId?: string,
  typeSlug?: string
) {
  if (typeSlug) {
    const labels: Record<string, string> = {
      movie: 'Film',
      tv: 'Dizi',
      game: 'Oyun',
      book: 'Kitap',
      'board-game': 'Masa Oyunu',
      concert: 'Konser',
      theater: 'Tiyatro',
      music: 'Albüm',
    };
    return labels[typeSlug] || typeSlug;
  }
  if (contentTypeId) {
    switch (contentTypeId) {
      case 1:
        return 'Film';
      case 2:
        return 'Dizi';
      case 3:
        return 'Oyun';
      case 4:
        return 'Kitap';
      case 5:
        return 'Albüm';
    }
  }

  if (contentId) {
    const typeFromId = parseInt(contentId.split('-')[0], 10);

    switch (typeFromId) {
      case 1:
        return 'Film';
      case 2:
        return 'Dizi';
      case 3:
        return 'Oyun';
      case 4:
        return 'Kitap';
      case 5:
        return 'Albüm';
    }
  }

  return 'Genel';
}

export function getProfileContentRoute(
  contentId: string,
  contentTypeId?: number,
  typeSlug?: string
): Route {
  if (typeSlug) return `/content/${typeSlug}/${contentId}` as Route;
  if (contentTypeId) {
    switch (contentTypeId) {
      case 1:
        return `/content/movie/${contentId}` as Route;
      case 2:
        return `/content/tv/${contentId}` as Route;
      case 3:
        return `/content/game/${contentId}` as Route;
      case 4:
        return `/content/book/${contentId}` as Route;
      case 5:
        return `/content/music/${contentId}` as Route;
    }
  }

  const typeFromId = parseInt(contentId.split('-')[0], 10);

  switch (typeFromId) {
    case 1:
      return `/content/movie/${contentId}` as Route;
    case 2:
      return `/content/tv/${contentId}` as Route;
    case 3:
      return `/content/game/${contentId}` as Route;
    case 4:
      return `/content/book/${contentId}` as Route;
    case 5:
      return `/content/music/${contentId}` as Route;
    default:
      return '/discussions' as Route;
  }
}
