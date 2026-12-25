import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import UpcomingDeskClock from './UpcomingDeskClock';

vi.mock('next-intl', () => ({
  useLocale: () => 'tr',
  useTranslations: () => (key: string, params?: Record<string, string>) => {
    if (key === 'released_35d9bc5') return 'Yayınlandı';
    if (key === 'value1_waiting_5edad48') return `${params?.value1} kişi bekliyor`;
    return key;
  },
}));

describe('UpcomingDeskClock', () => {
  const fixedNow = new Date('2026-12-18T12:00:00.000Z');

  it('renders days and hours flip tiles with soon state within 3 days', () => {
    const { container } = render(
      <UpcomingDeskClock
        releaseDate="2026-12-20T18:00:00.000Z"
        now={fixedNow}
        waitingCount={42}
      />
    );

    const clock = container.querySelector('.upcoming-desk-clock');
    expect(clock?.getAttribute('data-state')).toBe('soon');
    expect(screen.getByText('02')).toBeInTheDocument();
    expect(screen.getByText('06')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('renders hours and minutes when less than a day remains', () => {
    const { container } = render(
      <UpcomingDeskClock releaseDate="2026-12-18T17:35:00.000Z" now={fixedNow} />
    );

    const clock = container.querySelector('.upcoming-desk-clock');
    expect(clock?.getAttribute('data-state')).toBe('soon');
    expect(screen.getByText('05')).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();
  });

  it('renders minutes and seconds when less than an hour remains', () => {
    render(<UpcomingDeskClock releaseDate="2026-12-18T12:14:09.000Z" now={fixedNow} />);

    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('09')).toBeInTheDocument();
  });

  it('renders released flip plate when release date has passed', () => {
    const { container } = render(
      <UpcomingDeskClock releaseDate="2026-12-18T10:00:00.000Z" now={fixedNow} />
    );

    const clock = container.querySelector('.upcoming-desk-clock');
    expect(clock?.getAttribute('data-state')).toBe('released');
    expect(screen.getByText('Yayınlandı')).toBeInTheDocument();
  });

  it('uses default state for dates further than 3 days away', () => {
    const { container } = render(
      <UpcomingDeskClock releaseDate="2027-02-01T12:00:00.000Z" now={fixedNow} />
    );
    expect(container.querySelector('.upcoming-desk-clock')?.getAttribute('data-state')).toBe(
      'default'
    );
  });
});
