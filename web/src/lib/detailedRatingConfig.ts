export const BASE_RATING_CATEGORIES = ['story', 'originality'] as const;

const TYPE_BASE_RATING_OVERRIDES: Record<string, readonly string[]> = {
  concert: ['performance', 'soundQuality', 'atmosphere', 'setlistQuality'],
  theater: ['story', 'originality', 'acting', 'stagecraft', 'direction'],
};

const TYPE_RATING_CATEGORIES: Record<string, readonly string[]> = {
  movie: ['acting', 'cinematography'],
  tv: ['acting', 'cinematography'],
  game: ['graphics', 'gameplay'],
  book: ['writing', 'character'],
};

export const ADDITIONAL_RATING_CATEGORIES = [
  'hitFeel',
  'soundtrack',
  'worldBuilding',
  'pacing',
  'emotionalImpact',
  'replayability',
  'voiceActing',
  'difficulty',
  'levelDesign',
] as const;

export function getBaseRatingCategories(type: string): string[] {
  if (TYPE_BASE_RATING_OVERRIDES[type]) {
    return [...TYPE_BASE_RATING_OVERRIDES[type]];
  }
  return [...BASE_RATING_CATEGORIES, ...(TYPE_RATING_CATEGORIES[type] || [])];
}

export function getRatingCategories(type: string, additionalCategories: string[] = []): string[] {
  return [...new Set([...getBaseRatingCategories(type), ...additionalCategories])];
}
