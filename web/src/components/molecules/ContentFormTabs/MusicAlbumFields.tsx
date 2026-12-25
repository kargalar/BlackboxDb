import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MusicAlbum } from '@/lib/musicAlbum';

interface MusicAlbumFieldsProps {
  album: MusicAlbum;
  onChange: (album: MusicAlbum) => void;
  errors: Record<string, string>;
}

const inputClass =
  'w-full rounded-lg border border-gray-700 bg-transparent px-3 py-2 text-sm text-white';
const iconClass = 'rounded-lg p-2 text-gray-300 hover:bg-white/10 disabled:opacity-30';

export function MusicAlbumFields({ album, onChange, errors }: MusicAlbumFieldsProps) {
  const t = useTranslations('Music');

  function moveTrack(index: number, destination: number) {
    const tracks = [...album.tracks];
    const [track] = tracks.splice(index, 1);
    tracks.splice(destination, 0, track);
    onChange({ ...album, tracks });
  }

  return (
    <section className="space-y-4 border-t border-white/10 pt-5">
      <h3 className="text-lg font-semibold text-white">{t('albumDetails')}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm text-gray-300">
          <span>{t('artist')}</span>
          <input
            className={inputClass}
            maxLength={255}
            value={album.artist}
            onChange={(event) => onChange({ ...album, artist: event.target.value })}
          />
          {errors['musicAlbum.artist'] && (
            <span className="block text-red-400">{errors['musicAlbum.artist']}</span>
          )}
        </label>
        <label className="space-y-1 text-sm text-gray-300">
          <span>{t('albumLink')}</span>
          <input
            className={inputClass}
            value={album.spotifyUrl}
            placeholder="https://open.spotify.com/album/…"
            onChange={(event) => onChange({ ...album, spotifyUrl: event.target.value })}
          />
          {errors['musicAlbum.spotifyUrl'] && (
            <span className="block text-red-400">{errors['musicAlbum.spotifyUrl']}</span>
          )}
        </label>
      </div>

      <h4 className="font-semibold text-white">{t('tracks')}</h4>
      <ol className="space-y-3">
        {album.tracks.map((track, index) => {
          const error = errors[`musicAlbum.tracks.${index}`];
          return (
            <li key={index} className="rounded-xl border border-white/10 p-3">
              <div className="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
                <span className="text-sm tabular-nums text-gray-400">{index + 1}</span>
                {(['title', 'spotifyUrl'] as const).map((field) => (
                  <input
                    key={field}
                    className={inputClass}
                    value={track[field]}
                    maxLength={field === 'title' ? 255 : undefined}
                    aria-label={t(field === 'title' ? 'trackTitle' : 'trackLink')}
                    placeholder={t(field === 'title' ? 'trackTitle' : 'trackLink')}
                    onChange={(event) =>
                      onChange({
                        ...album,
                        tracks: album.tracks.map((row, position) =>
                          position === index ? { ...row, [field]: event.target.value } : row
                        ),
                      })
                    }
                  />
                ))}
                <div className="flex">
                  <button
                    type="button"
                    className={iconClass}
                    aria-label={t('moveUp')}
                    disabled={index === 0}
                    onClick={() => moveTrack(index, index - 1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className={iconClass}
                    aria-label={t('moveDown')}
                    disabled={index === album.tracks.length - 1}
                    onClick={() => moveTrack(index, index + 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    className={iconClass}
                    aria-label={t('removeTrack')}
                    onClick={() =>
                      onChange({
                        ...album,
                        tracks: album.tracks.filter((_, position) => position !== index),
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
            </li>
          );
        })}
      </ol>
      {errors['musicAlbum.tracks'] && (
        <p className="text-sm text-red-400">{errors['musicAlbum.tracks']}</p>
      )}
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/15"
        onClick={() =>
          onChange({ ...album, tracks: [...album.tracks, { title: '', spotifyUrl: '' }] })
        }
      >
        <Plus size={16} /> {t('addTrack')}
      </button>
    </section>
  );
}
