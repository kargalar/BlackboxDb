import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { describe, expect, it, vi } from 'vitest';
import { apolloClient } from '@/lib/apollo-client';
import { updateContent } from '@/services/admin/contentService';

vi.mock('@/lib/apollo-client', () => ({ apolloClient: { mutate: vi.fn() } }));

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
