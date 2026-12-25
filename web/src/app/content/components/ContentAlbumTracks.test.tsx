import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, expect, it, vi } from 'vitest';
import messages from '../../../../messages/tr.json';
import { ContentAlbumTracks } from './ContentAlbumTracks';

const api = vi.hoisted(() => ({ query: vi.fn(), rate: vi.fn(), refetch: vi.fn() }));
vi.mock('@apollo/client/react', () => ({
  useQuery: api.query,
  useMutation: () => [api.rate],
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'listener' }, loading: false }),
}));
vi.mock('@/components/atoms/LoginRequiredDialog', () => ({
  useLoginRequired: () => ({ showLoginDialog: vi.fn() }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  api.query.mockReturnValue({ refetch: api.refetch });
  api.rate.mockResolvedValue({ data: { rateMusicTrack: true } });
});

it('renders the track players immediately and rates only the selected track', async () => {
  const first = {
    title: 'İlk parça',
    spotifyUrl: 'https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh',
  };
  const second = {
    title: 'İkinci parça',
    spotifyUrl: 'https://open.spotify.com/track/1301WleyT98MSxVHPD3Baj',
  };
  render(
    <NextIntlClientProvider
      locale="tr"
      messages={{ Music: messages.Music }}
      timeZone="Europe/Istanbul"
    >
      <ContentAlbumTracks
        contentId="test-album"
        album={{
          artist: 'Sanatçı',
          spotifyUrl: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
          tracks: [first, second],
        }}
      />
    </NextIntlClientProvider>
  );
  expect(screen.getByTitle('İlk parça için Spotify oynatıcısı')).toHaveAttribute(
    'src',
    'https://open.spotify.com/embed/track/4iV5W9uYEdYUVa79Axb7Rh'
  );
  expect(screen.getByTitle('İkinci parça için Spotify oynatıcısı')).toHaveAttribute(
    'src',
    'https://open.spotify.com/embed/track/1301WleyT98MSxVHPD3Baj'
  );
  expect(
    screen.queryByRole('button', { name: 'İlk parça için oynatıcıyı aç' })
  ).not.toBeInTheDocument();
  const rating = screen.getByRole('group', { name: 'İkinci parça parçasına puan ver' });
  fireEvent.click(within(rating).getByRole('button', { name: '8.5' }));
  expect(api.rate).toHaveBeenCalledWith({
    variables: {
      track: { albumId: 'test-album', discNumber: 1, trackNumber: 2, title: 'İkinci parça' },
      rating: 8.5,
    },
  });
  await waitFor(() => expect(api.refetch).toHaveBeenCalledOnce());
});

it('keeps credits and lyrics out of the tracks panel and keeps alternate players', () => {
  render(
    <NextIntlClientProvider
      locale="tr"
      messages={{ Music: messages.Music }}
      timeZone="Europe/Istanbul"
    >
      <ContentAlbumTracks
        contentId="test-album"
        album={{
          artist: 'Sanatçı',
          spotifyUrl: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
          tracks: [],
          catalog: {
            source: 'MusicBrainz',
            sourceUrl: 'https://musicbrainz.org/release/1',
            copyrights: [],
            genres: [],
            tracks: [
              {
                title: 'Parça',
                artists: ['Sanatçı'],
                trackNumber: 1,
                discNumber: 1,
                credits: [
                  { name: 'Müzisyen', role: 'instrument', attributes: ['bass guitar', 'guitar'] },
                ],
                lyricsUrl: 'https://www.musixmatch.com/lyrics/artist/song',
                deezerUrl: 'https://www.deezer.com/track/3135556',
              },
              {
                title: 'Diğer parça',
                artists: ['Sanatçı'],
                trackNumber: 2,
                discNumber: 1,
                appleMusicUrl: 'https://music.apple.com/us/song/1622046238',
              },
            ],
          },
        }}
      />
    </NextIntlClientProvider>
  );
  const [track, otherTrack] = screen.getAllByRole('listitem');
  expect(within(track).queryByText('Müzisyen')).not.toBeInTheDocument();
  expect(
    within(track).queryByRole('link', { name: 'Şarkı sözlerini bul' })
  ).not.toBeInTheDocument();
  expect(within(track).getByTitle('Parça · Deezer')).toHaveAttribute(
    'src',
    'https://widget.deezer.com/widget/dark/track/3135556'
  );
  expect(within(otherTrack).getByTitle('Diğer parça · Apple Music')).toHaveAttribute(
    'src',
    'https://embed.music.apple.com/us/song/1622046238'
  );
});
