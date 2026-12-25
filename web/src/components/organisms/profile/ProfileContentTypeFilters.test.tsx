import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewsTab from './ReviewsTab';
import ActivityTab from './ActivityTab';
import ListsTab from './ListsTab';

const mocks = vi.hoisted(() => ({
  apolloQuery: vi.fn(),
  getUserLists: vi.fn(),
  getSavedLists: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/i18n/use-relative-time', () => ({
  useRelativeTime: () => () => 'just now',
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'viewer', username: 'viewer' } }),
}));
vi.mock('@/lib/apollo-client', () => ({
  apolloClient: {
    query: mocks.apolloQuery,
    mutate: vi.fn(),
  },
}));
vi.mock('@/services/graphql/list', () => ({
  getUserLists: mocks.getUserLists,
  getSavedLists: mocks.getSavedLists,
  createList: vi.fn(),
  saveList: vi.fn(),
  unsaveList: vi.fn(),
}));
vi.mock('@/services/userContentService', () => ({
  deleteContentWatch: vi.fn(),
  updateUserContentLog: vi.fn(),
}));
vi.mock('@/components/organisms/profile/ProfileListCard', () => ({
  default: ({ list }: { list: { name: string } }) => <div data-testid="list-card">{list.name}</div>,
}));
vi.mock('@/app/content/components/LogHistoryModal', () => ({
  default: () => null,
}));
vi.mock('../ReportModal', () => ({
  default: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Profile content-type filtering', () => {
  it('filters ReviewsTab comments by content type', async () => {
    mocks.apolloQuery.mockResolvedValue({
      data: {
        userComments: [
          {
            id: 1,
            description: 'Great movie review',
            isPublic: true,
            isSpoiler: false,
            createdAt: '2026-01-01T00:00:00Z',
            upvoteCount: 1,
            downvoteCount: 0,
            commentCount: 0,
            score: 1,
            content: {
              id: '1-10',
              title: 'Inception',
              contentType: { id: 1, name: 'MOVIE', slug: 'movie' },
            },
            author: { id: 'u1', username: 'reader' },
          },
          {
            id: 2,
            description: 'Great theater review',
            isPublic: true,
            isSpoiler: false,
            createdAt: '2026-01-02T00:00:00Z',
            upvoteCount: 1,
            downvoteCount: 0,
            commentCount: 0,
            score: 1,
            content: {
              id: '8-20',
              title: 'Hamlet',
              contentType: { id: 8, name: 'THEATER', slug: 'theater' },
            },
            author: { id: 'u1', username: 'reader' },
          },
        ],
      },
    });

    render(<ReviewsTab userId="u1" username="reader" />);

    expect(await screen.findByText('Great movie review')).toBeVisible();
    expect(screen.getByText('Great theater review')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /Theater/i }));

    expect(screen.queryByText('Great movie review')).not.toBeInTheDocument();
    expect(screen.getByText('Great theater review')).toBeVisible();
  });

  it('filters ActivityTab items by content type', () => {
    render(
      <ActivityTab
        activities={[
          {
            id: 'a1',
            userId: 'u1',
            activityType: 'LOG',
            isConsumed: true,
            date: '2026-01-01T00:00:00Z',
            content: {
              id: '1-10',
              title: 'Dune',
              contentTypeId: 1,
              contentType: { id: 1, name: 'MOVIE', slug: 'movie' },
            },
          },
          {
            id: 'a2',
            userId: 'u1',
            activityType: 'LOG',
            isConsumed: true,
            date: '2026-01-02T00:00:00Z',
            content: {
              id: '6-30',
              title: 'Catan',
              contentTypeId: 6,
              contentType: { id: 6, name: 'BOARD-GAME', slug: 'board-game' },
            },
          },
        ]}
        onActivityUpdate={vi.fn()}
      />
    );

    expect(screen.getAllByText('Dune').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Catan').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /BoardGames/i }));

    expect(screen.queryByText('Dune')).not.toBeInTheDocument();
    expect(screen.getAllByText('Catan').length).toBeGreaterThan(0);
  });

  it('filters ListsTab lists by content type', async () => {
    mocks.getUserLists.mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Top Movies',
          contentTypeId: 1,
          contentType: { id: 1, name: 'MOVIE', slug: 'movie' },
        },
        {
          id: 2,
          name: 'Favorite Albums',
          contentTypeId: 5,
          contentType: { id: 5, name: 'MUSIC', slug: 'music' },
        },
      ],
    });
    mocks.getSavedLists.mockResolvedValue({ data: [] });

    render(<ListsTab username="reader" isOwnProfile={false} />);

    expect(await screen.findByText('Top Movies')).toBeVisible();
    expect(screen.getByText('Favorite Albums')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: /Music/i }));

    await waitFor(() => expect(screen.queryByText('Top Movies')).not.toBeInTheDocument());
    expect(screen.getByText('Favorite Albums')).toBeVisible();
  });
});
