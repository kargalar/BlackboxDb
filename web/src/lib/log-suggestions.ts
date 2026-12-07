export interface TaggedUserSuggestion {
  id: string;
  username: string;
  picturePath?: string;
  isCustom?: boolean;
}

const STORAGE_KEYS = { tags: 'bb_recent_tags', users: 'bb_recent_with_who' } as const;

function readArray(key: string): unknown[] {
  if (typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeArray(key: string, values: unknown[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Suggestions still work in memory when browser storage is unavailable.
  }
}

const LEGACY_PREFIX = 'legacy:';
const LEGACY_RECOMMENDER_PREFIX = 'legacy:recommender:';
const WITH_PREFIX = 'with:';

function toSuggestedTag(tag: string): string | null {
  const value = tag.trim();
  if (value.startsWith(LEGACY_RECOMMENDER_PREFIX)) {
    return value.substring(LEGACY_RECOMMENDER_PREFIX.length).trim() || null;
  }
  return value.startsWith(LEGACY_PREFIX) || value.startsWith(WITH_PREFIX) ? null : value;
}

export function getCustomTaggedUser(tag: string): TaggedUserSuggestion | null {
  if (!tag.startsWith(WITH_PREFIX)) return null;
  const username = tag.slice(WITH_PREFIX.length).trim();
  return username ? { id: `custom-${username}`, username, isCustom: true } : null;
}

function readStoredTags(): string[] {
  return readArray(STORAGE_KEYS.tags).filter((tag): tag is string => typeof tag === 'string');
}

function getTagSuggestions(tags: string[]): string[] {
  const names = new Set(
    getRecentTaggedUsers().map(({ username }) => username.trim().toLowerCase())
  );
  const unique = new Map<string, string>();
  for (const tag of tags) {
    const value = toSuggestedTag(tag);
    if (!value) continue;
    const key = value.toLowerCase();
    if (!names.has(key) && !unique.has(key)) unique.set(key, value);
  }
  return [...unique.values()];
}

export function getRecentTags(): string[] {
  return getTagSuggestions(readStoredTags());
}

export function getRecentTaggedUsers(): TaggedUserSuggestion[] {
  return readArray(STORAGE_KEYS.users).filter((user): user is TaggedUserSuggestion => {
    if (!user || typeof user !== 'object') return false;
    return (
      'id' in user &&
      typeof user.id === 'string' &&
      'username' in user &&
      typeof user.username === 'string' &&
      Boolean(user.username.trim())
    );
  });
}

export function rememberTags(tags: string[]): string[] {
  const merged = getTagSuggestions([...tags, ...readStoredTags()]);
  writeArray(STORAGE_KEYS.tags, merged);
  return merged;
}

export function rememberTaggedUsers(users: TaggedUserSuggestion[]): TaggedUserSuggestion[] {
  const unique = new Map<string, TaggedUserSuggestion>();
  for (const user of [...users, ...getRecentTaggedUsers()]) {
    const username = user.username.trim();
    const key = user.isCustom ? `custom:${username.toLowerCase()}` : user.id;
    if (username && !unique.has(key)) unique.set(key, { ...user, username });
  }
  const merged = [...unique.values()];
  writeArray(STORAGE_KEYS.users, merged);
  return merged;
}
