import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import messages from '../../../../messages/tr.json';
import { ContentAlbumTracks } from './ContentAlbumTracks';

const api = vi.hoisted(() => ({ comment: vi.fn(), refetch: vi.fn() }));
vi.mock('@apollo/client/react', () => ({
  useQuery: (_query: unknown, { variables }: { variables: { track?: { trackNumber: number } } }) =>
    variables.track
      ? {
          refetch: api.refetch,
          data: {
            musicTrackComments: {
              nextCursor: null,
              items: [
                {
                  id: variables.track.trackNumber,
                  authorId: 'listener',
                  username: 'Dinleyici',
                  body: `Parça ${variables.track.trackNumber} yorumu`,
                  createdAt: '2026-12-11T12:00:00.000Z',
                },
              ],
            },
          },
        }
      : { data: { musicTrackRatings: [] } },
  useMutation: () => [api.comment],
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'listener' }, loading: false, isPrivileged: false }),
}));
vi.mock('@/components/atoms/LoginRequiredDialog', () => ({
  useLoginRequired: () => ({ showLoginDialog: vi.fn() }),
}));

it('opens each track’s comments from its row and posts to the selected track only', async () => {
  // jsdom does not implement the native dialog methods.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  api.comment.mockResolvedValue({ data: { addMusicTrackComment: true } });
  render(
    <NextIntlClientProvider
      locale="tr"
      messages={{ Music: messages.Music, Ui: messages.Ui }}
      timeZone="Europe/Istanbul"
    >
      <ContentAlbumTracks
        contentId="album"
        album={{
          artist: 'Sanatçı',
          spotifyUrl: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
          tracks: [
            {
              title: 'Birinci',
              spotifyUrl: 'https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh',
            },
            {
              title: 'İkinci',
              spotifyUrl: 'https://open.spotify.com/track/1301WleyT98MSxVHPD3Baj',
            },
          ],
        }}
      />
    </NextIntlClientProvider>
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Parça yorumları · Birinci' }));
  const first = within(screen.getByRole('dialog', { name: 'Parça yorumları' }));
  expect(first.getByText('Parça 1 yorumu')).toBeInTheDocument();
  fireEvent.click(first.getByRole('button', { name: 'Kapat' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Parça yorumları · İkinci' }));
  const second = within(screen.getByRole('dialog', { name: 'Parça yorumları' }));
  expect(second.queryByText('Parça 1 yorumu')).not.toBeInTheDocument();
  expect(second.getByText('Parça 2 yorumu')).toBeInTheDocument();
  fireEvent.change(second.getByRole('textbox', { name: 'Bu parça hakkında yorum yazın' }), {
    target: { value: '  Güzel kayıt  ' },
  });
  fireEvent.click(second.getByRole('button', { name: 'Yorumu gönder' }));
  expect(api.comment).toHaveBeenCalledWith({
    variables: {
      track: { albumId: 'album', discNumber: 1, trackNumber: 2, title: 'İkinci' },
      body: 'Güzel kayıt',
    },
  });
  await waitFor(() => expect(api.refetch).toHaveBeenCalledOnce());
});
