import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import UserProfilePage from './page';

const mocks = vi.hoisted(() => ({
  tab: '',
  getUserByUsername: vi.fn(),
  getProfileLibrarySummary: vi.fn(),
  getProfileFeatured: vi.fn(),
  getProfileFollowSummary: vi.fn(),
  getUserWatchedContent: vi.fn(),
  getActivityFeed: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ username: 'reader' }),
  useSearchParams: () => new URLSearchParams(mocks.tab),
}));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/hooks/usePageTitle', () => ({ usePageTitle: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'viewer', username: 'viewer' }, loading: false }),
}));
vi.mock('@/components/organisms/profile/ProfileHeader', () => ({
  default: ({ appUser }: { appUser: { username: string } }) => <h1>{appUser.username}</h1>,
}));
vi.mock('@/services/database/userService', () => ({ getUserByUsername: mocks.getUserByUsername }));
vi.mock('@/services/database/contentService', () => ({
  getUserWatchedContent: mocks.getUserWatchedContent,
}));
vi.mock('@/services/graphql/person', () => ({
  fetchUserFavoritePeople: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/services/graphql/profile', () => ({
  getProfileLibrarySummary: mocks.getProfileLibrarySummary,
  getProfileFeatured: mocks.getProfileFeatured,
  getProfileFollowSummary: mocks.getProfileFollowSummary,
}));
vi.mock('@/services/userContentService', () => ({ getActivityFeed: mocks.getActivityFeed }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tab = '';
  mocks.getUserByUsername.mockResolvedValue({ data: { id: 'profile-user', username: 'reader' } });
  mocks.getProfileLibrarySummary.mockImplementation(() => new Promise(() => {}));
  mocks.getProfileFeatured.mockResolvedValue({});
  mocks.getProfileFollowSummary.mockResolvedValue({
    followersCount: 0,
    followingCount: 0,
    isFollowing: false,
  });
  mocks.getActivityFeed.mockResolvedValue({ data: [] });
});

it('shows the header and tabs while the home summary is still loading', async () => {
  render(<UserProfilePage />);

  expect(await screen.findByRole('heading', { name: 'reader' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reviews' })).toBeVisible();
  await waitFor(() =>
    expect(mocks.getProfileLibrarySummary).toHaveBeenCalledWith('profile-user', true)
  );
  expect(screen.getByRole('status', { name: 'loading' })).toBeVisible();
  expect(mocks.getUserWatchedContent).not.toHaveBeenCalled();
});

it('loads just the header counts when visiting the reviews tab directly', async () => {
  mocks.tab = 'tab=reviews';
  render(<UserProfilePage />);

  expect(await screen.findByRole('heading', { name: 'reader' })).toBeVisible();
  await waitFor(() =>
    expect(mocks.getProfileLibrarySummary).toHaveBeenCalledWith('profile-user', false)
  );
  expect(mocks.getProfileLibrarySummary).toHaveBeenCalledTimes(1);
  expect(mocks.getActivityFeed).not.toHaveBeenCalled();
  expect(mocks.getProfileFeatured).not.toHaveBeenCalled();
  expect(mocks.getUserWatchedContent).not.toHaveBeenCalled();
});

it('renders tabs for all content types including board games, music, concerts, and theater', async () => {
  render(<UserProfilePage />);

  expect(await screen.findByRole('heading', { name: 'reader' })).toBeVisible();
  for (const tab of ['Movies', 'TV', 'Games', 'Books', 'BoardGames', 'Music', 'Concerts', 'Theater']) {
    expect(screen.getByRole('button', { name: tab })).toBeVisible();
  }
});

it.each([
  ['tab=boardgames', 'BOARD-GAME'],
  ['tab=music', 'MUSIC'],
  ['tab=concerts', 'CONCERT'],
  ['tab=theater', 'THEATER'],
])('loads only the requested content type when visiting %s', async (tabQuery, expectedType) => {
  mocks.tab = tabQuery;
  mocks.getUserWatchedContent.mockResolvedValue({ data: [] });
  render(<UserProfilePage />);

  expect(await screen.findByRole('heading', { name: 'reader' })).toBeVisible();
  await waitFor(() =>
    expect(mocks.getUserWatchedContent).toHaveBeenCalledWith('profile-user', expectedType)
  );
  expect(mocks.getUserWatchedContent).toHaveBeenCalledTimes(1);
});
