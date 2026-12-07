import { useEffect, useState } from 'react';
import {
  getCustomTaggedUser,
  getRecentTaggedUsers,
  getRecentTags,
  rememberTaggedUsers,
  rememberTags,
  type TaggedUserSuggestion,
} from '@/lib/log-suggestions';

export function useLogSuggestions(isOpen: boolean) {
  const [availableTags, setAvailableTags] = useState(getRecentTags);
  const [previousTaggedUsers, setPreviousTaggedUsers] = useState(getRecentTaggedUsers);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function loadSuggestions() {
      try {
        const { getUserContentLogSuggestions } = await import('@/services/userContentService');
        const suggestions = await getUserContentLogSuggestions();
        if (cancelled || !suggestions) return;

        const customUsers = suggestions.tags
          .map(getCustomTaggedUser)
          .filter((user) => user !== null);
        setPreviousTaggedUsers(rememberTaggedUsers([...suggestions.taggedUsers, ...customUsers]));
        setAvailableTags(rememberTags(suggestions.tags));
      } catch {
        // Keep the browser's recent suggestions when the history request fails.
      }
    }

    void loadSuggestions();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  function rememberSuggestedTags(tags: string[]) {
    setAvailableTags(rememberTags(tags));
  }

  function rememberSuggestedUsers(users: TaggedUserSuggestion[]) {
    setPreviousTaggedUsers(rememberTaggedUsers(users));
    setAvailableTags(rememberTags([]));
  }

  return { availableTags, previousTaggedUsers, rememberSuggestedTags, rememberSuggestedUsers };
}
