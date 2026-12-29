import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { describe, expect, it, vi } from 'vitest';
import { apolloClient } from '@/lib/apollo-client';
import { getGraphQLErrorMessage } from '@/lib/graphqlHelpers';
import { updateContent } from '@/services/admin/contentService';

vi.mock('@/lib/apollo-client', () => ({ apolloClient: { mutate: vi.fn() } }));

describe('getGraphQLErrorMessage', () => {
  it('extracts the first message from CombinedGraphQLErrors', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'TMDB ID already belongs to content "War of the Worlds" (war-of-the-worlds).' }],
    });

    expect(getGraphQLErrorMessage(error, 'Fallback')).toBe(
      'TMDB ID already belongs to content "War of the Worlds" (war-of-the-worlds).'
    );
  });

  it('falls back when error has no usable message', () => {
    expect(getGraphQLErrorMessage(null, 'Fallback')).toBe('Fallback');
    expect(getGraphQLErrorMessage(undefined, 'Fallback')).toBe('Fallback');
  });
});

describe('updateContent', () => {
  it('returns the GraphQL error when Apollo resolves without update data', async () => {
    const error = new CombinedGraphQLErrors({ errors: [{ message: 'Could not update content' }] });
    vi.mocked(apolloClient.mutate).mockResolvedValueOnce({ data: undefined, error });

    await expect(updateContent('content-id', { title: 'New title' })).resolves.toEqual({
      data: undefined,
      error,
    });
  });

  it('returns the updated content on success', async () => {
    const content = { id: 'content-id', title: 'New title' };
    vi.mocked(apolloClient.mutate).mockResolvedValueOnce({ data: { updateContent: content } });

    await expect(updateContent(content.id, { title: content.title })).resolves.toEqual({
      data: content,
    });
  });
});
