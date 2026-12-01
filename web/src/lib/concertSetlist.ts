export interface ConcertSetlistItem {
  order?: number;
  title: string;
  note?: string | null;
  isEncore?: boolean;
}

export const CONCERT_TYPE_OPTIONS = [
  'solo',
  'festival',
  'acoustic',
  'symphonic',
  'tribute',
  'album_launch',
  'live_recording',
  'dj_set',
  'other',
] as const;

export const THEATER_STAGE_FORMATS = [
  'drama',
  'musical',
  'opera',
  'ballet',
  'one_person',
  'standup',
  'improvisation',
  'puppet',
  'experimental',
  'children',
  'other',
] as const;
