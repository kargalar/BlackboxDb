import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useQuery } from '@apollo/client/react';
import { getContentById, updateContent } from '@/services/adminService';
import ManageImagesModal from './ManageImagesModal';

vi.mock('@apollo/client/react', () => ({ useQuery: vi.fn(), useMutation: () => [vi.fn()] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { isModerator: true } }) }));
vi.mock('@/services/adminService', () => ({ getContentById: vi.fn(), updateContent: vi.fn() }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('sets a gallery screenshot as the public backdrop and refreshes the content', async () => {
  const imageUrl = '/uploads/screenshots/example/shot.png';
  const refetch = vi.fn().mockResolvedValue({});
  vi.mocked(useQuery).mockReturnValue({
    data: { content: { images: [], screenshots: [{ id: 12, imageUrl }] } },
    refetch,
  } as unknown as ReturnType<typeof useQuery>);
  const current = { id: 'example', lockedFields: ['backdropUrl'] } as NonNullable<Awaited<ReturnType<typeof getContentById>>['data']>;
  vi.mocked(getContentById).mockResolvedValue({ data: current });
  vi.mocked(updateContent).mockResolvedValue({ data: { ...current, backdropUrl: imageUrl } });
  const onImagesChanged = vi.fn();

  render(<ManageImagesModal isOpen onClose={vi.fn()} contentId="example" contentTitle="Example" onImagesChanged={onImagesChanged} />);
  fireEvent.click(screen.getByRole('button', { name: 'arkaplanlar_backdrop_40b7fb0' }));
  fireEvent.click(screen.getByRole('button', { name: /arkaplan_olarak_kullan_2f91d3a/ }));

  await waitFor(() => expect(onImagesChanged).toHaveBeenCalledOnce());
  expect(updateContent).toHaveBeenCalledExactlyOnceWith('example', {
    backdropUrl: imageUrl,
    autoSelectHighestVotedMedia: false,
    lockedFields: ['backdropUrl'],
  });
  expect(refetch).toHaveBeenCalledOnce();
});
