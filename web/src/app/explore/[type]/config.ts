export interface ContentTypeConfig {
  title: string;
  subtitle: string;
  contentTypeId?: number;
  defaultQuery: string;
  itemsPerPage: number;
  icon: string;
}

export const CONTENT_CONFIG: Record<string, ContentTypeConfig> = {
  movie: {
    title: 'Filmler',
    subtitle: 'En popüler filmleri keşfedin',
    contentTypeId: 1,
    defaultQuery: 'popular movies',
    itemsPerPage: 24,
    icon: '🎬',
  },
  tv: {
    title: 'TV Dizileri',
    subtitle: 'En popüler dizileri keşfedin',
    contentTypeId: 2,
    defaultQuery: 'popular tv shows',
    itemsPerPage: 24,
    icon: '📺',
  },
  book: {
    title: 'Kitaplar',
    subtitle: 'En popüler kitapları keşfedin',
    contentTypeId: 4,
    defaultQuery: 'bestseller',
    itemsPerPage: 24,
    icon: '📚',
  },
  'board-game': {
    title: 'Masa Oyunları',
    subtitle: 'Masa oyunlarını keşfedin',
    defaultQuery: '',
    itemsPerPage: 24,
    icon: '🎲',
  },
  game: {
    title: 'Oyunlar',
    subtitle: 'En popüler oyunları keşfedin',
    contentTypeId: 3,
    defaultQuery: 'trending games',
    itemsPerPage: 48,
    icon: '🎮',
  },
  concert: {
    title: 'Konserler',
    subtitle: 'Canlı konserleri keşfedin',
    defaultQuery: '',
    itemsPerPage: 24,
    icon: '🎤',
  },
  theater: {
    title: 'Tiyatro',
    subtitle: 'Tiyatro oyunlarını keşfedin',
    defaultQuery: '',
    itemsPerPage: 24,
    icon: '🎭',
  },
  music: {
    title: 'Albümler',
    subtitle: 'Müzik albümlerini keşfedin',
    defaultQuery: '',
    itemsPerPage: 24,
    icon: '💿',
  },
};
