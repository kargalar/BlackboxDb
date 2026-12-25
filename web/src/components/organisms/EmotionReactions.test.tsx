import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EmotionReactions from './EmotionReactions';
import { CONTENT_EMOTIONS } from '@/services/graphql/emotions';

const mocks = vi.hoisted(() => ({
  getContentEmotionSummary: vi.fn(),
  setContentEmotion: vi.fn(),
  showLoginDialog: vi.fn(),
  user: { id: 'user-1' } as { id: string } | null,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/components/atoms/LoginRequiredDialog', () => ({
  useLoginRequired: () => ({ showLoginDialog: mocks.showLoginDialog }),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));
vi.mock('@/services/emotionService', () => ({
  getContentEmotionSummary: mocks.getContentEmotionSummary,
  setContentEmotion: mocks.setContentEmotion,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.user = { id: 'user-1' };
});

describe('EmotionReactions', () => {
  it('renders a single stacked emoji button and opens a dialog with given reactions and picker', async () => {
    mocks.getContentEmotionSummary.mockResolvedValue({
      myEmotion: 'romantic',
      counts: [
        { emotion: 'scary', count: 3 },
        { emotion: 'romantic', count: 5 },
        { emotion: 'inspiring', count: 2 },
      ],
    });

    render(<EmotionReactions contentId="content-1" />);

    const trigger = await screen.findByRole('button', { name: 'title' });
    await waitFor(() => {
      expect(trigger).toHaveTextContent('😍😱🤩10');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('description')).toBeInTheDocument();

    const emotionButtons = CONTENT_EMOTIONS.map(({ id }) =>
      screen.getByRole('button', { name: new RegExp(`emotions\\.${id}`) })
    );
    expect(emotionButtons).toHaveLength(8);

    const romanticBtn = screen.getByRole('button', {
      name: /"label":"emotions\.romantic","count":5/,
    });
    expect(romanticBtn).toHaveAttribute('aria-pressed', 'true');
    expect(romanticBtn).toHaveAttribute(
      'title',
      'reactionAria:{"label":"emotions.romantic","count":5}\ndescriptions.romantic'
    );

    const inspiringBtn = screen.getByRole('button', { name: /emotions\.inspiring/ });
    expect(inspiringBtn).toHaveAttribute('aria-pressed', 'false');
    expect(inspiringBtn).toHaveAttribute(
      'title',
      'reactionAria:{"label":"emotions.inspiring","count":2}\ndescriptions.inspiring'
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('submits the selected emotion and toggles off when clicked again inside the dialog', async () => {
    mocks.getContentEmotionSummary.mockResolvedValue({
      myEmotion: 'inspiring',
      counts: [{ emotion: 'inspiring', count: 1 }],
    });
    mocks.setContentEmotion.mockResolvedValue({
      myEmotion: null,
      counts: [],
    });

    render(<EmotionReactions contentId="content-2" />);

    const trigger = await screen.findByRole('button', { name: 'title' });
    fireEvent.click(trigger);

    const inspiringBtn = await screen.findByRole('button', { name: /emotions\.inspiring/ });
    fireEvent.click(inspiringBtn);

    await waitFor(() => {
      expect(mocks.setContentEmotion).toHaveBeenCalledWith('content-2', null);
    });
    expect(inspiringBtn).toHaveAttribute('aria-pressed', 'false');
  });
});
