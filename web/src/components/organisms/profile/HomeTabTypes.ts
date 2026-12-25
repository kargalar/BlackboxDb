import type { Content } from '@/types/content';
import type { CatalogContentType } from '@/types/unified-content';
import type { PersonData } from '@/services/graphql/person';
import type { ProfileActivityDay } from '@/services/graphql/profile';

/** State for a single content item's user-interaction flags */
export interface ItemState {
  isConsumed: boolean;
  isFavorite: boolean;
  isConsumeLater: boolean;
  isContinuing: boolean;
}

/** All item states keyed by content ID */
export type ItemStatesMap = Record<string | number, ItemState>;

/** Default state for an item with no existing state */
export const DEFAULT_ITEM_STATE: ItemState = {
  isConsumed: false,
  isFavorite: false,
  isConsumeLater: false,
  isContinuing: false,
};

/** Content type strings used across HomeTab sub-components */
export type FeaturedType = 'movies' | 'tv' | 'games' | 'books';
export type ContentType = CatalogContentType;
export type ProfileContentTabName =
  | 'Movies'
  | 'TV'
  | 'Games'
  | 'Books'
  | 'BoardGames'
  | 'Music'
  | 'Concerts'
  | 'Theater';

/** Handlers passed from the hook to interactive components */
export interface ContentActionHandlers {
  handleWatchToggle: (item: Content) => Promise<void>;
  handleFavoriteToggle: (item: Content) => Promise<void>;
  handleWatchlistToggle: (item: Content) => Promise<void>;
  handleContinuingToggle: (item: Content) => Promise<void>;
  handleAddToList: (item: Content, contentType: ContentType) => void;
}

export interface HomeTabProps {
  userId: string;
  username: string;
  recent: Content[];
  continuing: Content[];
  activityDays: ProfileActivityDay[];
  activityVersion: number;
  featured?: Record<FeaturedType, Content[]>;
  favoritePeople?: PersonData[];
  activityFeed?: any[];
  isOwnProfile?: boolean;
  hiddenRecentTypes?: string[];
  openFeaturedEditor?: boolean;
  onFeaturedEditorOpened?: () => void;
  onFeaturedUpdate?: () => void;
  onLibraryChanged?: (content: Content) => void;
  onShowAll?: (tabName: ProfileContentTabName | 'Stats') => void;
}
