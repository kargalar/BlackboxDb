import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HomeTab from './HomeTab';
import EditProfileDialog from './EditProfileDialog';

const mocks = vi.hoisted(() => ({
  updateUserProfile: vi.fn(),
}));

vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/contexts/GlobalSettingsContext', () => ({
  useGlobalSettings: () => ({ settings: { isBookEnabled: true } }),
}));
vi.mock('@/services/database/userService', () => ({
  updateUserProfile: mocks.updateUserProfile,
}));
vi.mock('./hooks/useHomeTabState', () => ({
  useHomeTabState: () => ({
    itemStates: {},
    featuredType: 'movies',
    setFeaturedType: vi.fn(),
    showFeaturedDialog: false,
    setShowFeaturedDialog: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    selectedContentIds: [],
    toggleContentSelection: vi.fn(),
    filteredContent: [],
    catalogStatus: 'ready',
    retryCatalog: vi.fn(),
    isSaving: false,
    handleSaveFeatured: vi.fn(),
    getSelectedContentItems: () => [],
    draggedId: null,
    dragOverId: null,
    handleDragStart: vi.fn(),
    handleDragOver: vi.fn(),
    handleDragEnd: vi.fn(),
    handleDrop: vi.fn(),
    heatmapSelectedDay: undefined,
    setHeatmapSelectedDay: vi.fn(),
    showAddToListModal: false,
    setShowAddToListModal: vi.fn(),
    selectedContentForList: null,
    setSelectedContentForList: vi.fn(),
    selectedContentType: 'movie',
    handlers: {
      handleWatchToggle: vi.fn(),
      handleFavoriteToggle: vi.fn(),
      handleWatchlistToggle: vi.fn(),
      handleContinuingToggle: vi.fn(),
      handleAddToList: vi.fn(),
    },
  }),
}));
vi.mock('./components/ActivitySection', () => ({
  default: ({ title, contentType }: { title: string; contentType: string }) => (
    <section data-testid={`recent-${contentType}`}>{title}</section>
  ),
}));
vi.mock('./components/ContinuingContentSection', () => ({
  default: () => <div data-testid="continuing-section" />,
}));
vi.mock('./components/FeaturedContentSection', () => ({
  default: () => <div data-testid="featured-section" />,
}));
vi.mock('./components/StatsHeatmapSection', () => ({
  StatsHeatmapSection: () => <div data-testid="heatmap-section" />,
}));
vi.mock('./components/RecentActivityList', () => ({
  RecentActivityList: () => <div data-testid="activity-list" />,
}));
vi.mock('./components/RecentReviewsSection', () => ({
  default: () => <div data-testid="reviews-section" />,
}));
vi.mock('./components/FavoritePeopleSection', () => ({
  FavoritePeopleSection: () => <div data-testid="favorite-people-section" />,
}));

const sampleRecent = [
  { id: '1', title: 'Movie', contentType: { id: 1, name: 'MOVIE', slug: 'movie' } },
  { id: '2', title: 'TV', contentType: { id: 2, name: 'TV', slug: 'tv' } },
  { id: '3', title: 'Game', contentType: { id: 3, name: 'GAME', slug: 'game' } },
  { id: '4', title: 'Book', contentType: { id: 4, name: 'BOOK', slug: 'book' } },
  { id: '5', title: 'Music', contentType: { id: 5, name: 'MUSIC', slug: 'music' } },
  { id: '6', title: 'Board', contentType: { id: 6, name: 'BOARD-GAME', slug: 'board-game' } },
  { id: '7', title: 'Concert', contentType: { id: 7, name: 'CONCERT', slug: 'concert' } },
  { id: '8', title: 'Theater', contentType: { id: 8, name: 'THEATER', slug: 'theater' } },
] as any[];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateUserProfile.mockResolvedValue({ success: true });
});

describe('HomeTab recent sections', () => {
  it('renders recent sections for all 8 content types at the very top of the home tab', () => {
    const { container } = render(
      <HomeTab
        userId="u1"
        username="reader"
        recent={sampleRecent}
        continuing={[]}
        activityDays={[]}
        activityVersion={0}
      />
    );

    const blocks = container.querySelectorAll('.profile-home-page > .profile-home-block');
    expect(blocks[0]).toHaveClass('profile-content-activity-grid');
    expect(blocks[1]).toHaveClass('profile-continuing-block');

    for (const type of ['movie', 'tv', 'book', 'game', 'board-game', 'music', 'concert', 'theater']) {
      expect(screen.getByTestId(`recent-${type}`)).toBeVisible();
    }
  });

  it('hides recent sections listed in hiddenRecentTypes', () => {
    render(
      <HomeTab
        userId="u1"
        username="reader"
        recent={sampleRecent}
        continuing={[]}
        activityDays={[]}
        activityVersion={0}
        hiddenRecentTypes={['board-game', 'theater']}
      />
    );

    expect(screen.queryByTestId('recent-board-game')).not.toBeInTheDocument();
    expect(screen.queryByTestId('recent-theater')).not.toBeInTheDocument();
    expect(screen.getByTestId('recent-movie')).toBeVisible();
    expect(screen.getByTestId('recent-music')).toBeVisible();
    expect(screen.getByTestId('recent-concert')).toBeVisible();
  });
});

describe('EditProfileDialog recent visibility settings', () => {
  it('toggles content type visibility and saves hiddenProfileRecentTypes', async () => {
    const onClose = vi.fn();
    const onProfileUpdated = vi.fn();

    render(
      <EditProfileDialog
        isOpen={true}
        onClose={onClose}
        user={{
          id: 'u1',
          username: 'reader',
          email: 'reader@example.com',
          bio: null,
          location: null,
          website: null,
          picturePath: null,
          hiddenProfileRecentTypes: ['concert'],
          createdAt: '2026-01-01',
        }}
        onProfileUpdated={onProfileUpdated}
      />
    );

    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(8);

    // Toggle Theater off (hide) and Concert on (show)
    fireEvent.click(screen.getByRole('switch', { name: /Theater/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Concerts/i }));
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() =>
      expect(mocks.updateUserProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          hiddenProfileRecentTypes: ['theater'],
        })
      )
    );
    expect(onProfileUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        hiddenProfileRecentTypes: ['theater'],
      })
    );
    expect(onClose).toHaveBeenCalled();
  });
});
