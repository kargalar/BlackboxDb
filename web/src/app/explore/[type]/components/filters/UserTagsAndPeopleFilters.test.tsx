import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../../../messages/tr.json';
import { UserTagFilter } from './UserTagFilter';
import { UserTaggedPersonFilter } from './UserTaggedPersonFilter';

afterEach(() => {
  cleanup();
});

describe('UserTagFilter', () => {
  it('renders user tags with counts, filters via search, and triggers toggle/clear', () => {
    const onToggleTag = vi.fn();
    const onClear = vi.fn();

    render(
      <NextIntlClientProvider locale="tr" messages={messages} timeZone="UTC">
        <UserTagFilter
          selectedTags={['sinema']}
          isExpanded={true}
          onToggleSection={vi.fn()}
          onToggleTag={onToggleTag}
          onClear={onClear}
          filterCounts={{ sinema: 5, nostalji: 2 }}
        />
      </NextIntlClientProvider>
    );

    expect(screen.getByText('sinema')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('nostalji')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    const sinemaCheckbox = screen.getByLabelText(/sinema/i) as HTMLInputElement;
    const nostaljiCheckbox = screen.getByLabelText(/nostalji/i) as HTMLInputElement;
    expect(sinemaCheckbox.checked).toBe(true);
    expect(nostaljiCheckbox.checked).toBe(false);

    fireEvent.click(nostaljiCheckbox);
    expect(onToggleTag).toHaveBeenCalledWith('nostalji');

    const searchInput = screen.getByPlaceholderText(messages.Explore.FilterSidebar.placeholders.userTag);
    fireEvent.change(searchInput, { target: { value: 'nost' } });
    expect(screen.queryByText('sinema')).not.toBeInTheDocument();
    expect(screen.getByText('nostalji')).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    expect(screen.getByText(messages.Explore.FilterSidebar.empty.noResults)).toBeInTheDocument();

    const clearBtn = screen.getByTitle('Temizle');
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('renders empty state when user has no tags', () => {
    render(
      <NextIntlClientProvider locale="tr" messages={messages} timeZone="UTC">
        <UserTagFilter
          selectedTags={[]}
          isExpanded={true}
          onToggleSection={vi.fn()}
          onToggleTag={vi.fn()}
          onClear={vi.fn()}
          filterCounts={{}}
        />
      </NextIntlClientProvider>
    );

    expect(screen.getByText(messages.Explore.FilterSidebar.empty.userTags)).toBeInTheDocument();
  });
});

describe('UserTaggedPersonFilter', () => {
  it('resolves registered @username and custom with: labels, searches, and triggers toggle/clear', () => {
    const onTogglePerson = vi.fn();
    const onClear = vi.fn();
    const userId = '11111111-1111-1111-1111-111111111111';

    render(
      <NextIntlClientProvider locale="tr" messages={messages} timeZone="UTC">
        <UserTaggedPersonFilter
          selectedPeople={[`user:${userId}`]}
          taggedUsersMap={{
            [userId]: { id: userId, username: 'beyza' },
          }}
          isExpanded={true}
          onToggleSection={vi.fn()}
          onTogglePerson={onTogglePerson}
          onClear={onClear}
          filterCounts={{
            [`user:${userId}`]: 4,
            'with:Zeynel': 3,
          }}
        />
      </NextIntlClientProvider>
    );

    expect(screen.getByText('@beyza')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('Zeynel')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    const registeredCheckbox = screen.getByLabelText(/@beyza/i) as HTMLInputElement;
    const customCheckbox = screen.getByLabelText(/Zeynel/i) as HTMLInputElement;
    expect(registeredCheckbox.checked).toBe(true);
    expect(customCheckbox.checked).toBe(false);

    fireEvent.click(customCheckbox);
    expect(onTogglePerson).toHaveBeenCalledWith('with:Zeynel');

    const searchInput = screen.getByPlaceholderText(
      messages.Explore.FilterSidebar.placeholders.userTaggedPerson
    );
    fireEvent.change(searchInput, { target: { value: 'zey' } });
    expect(screen.queryByText('@beyza')).not.toBeInTheDocument();
    expect(screen.getByText('Zeynel')).toBeInTheDocument();

    const clearBtn = screen.getByTitle('Temizle');
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('renders empty state when user has no tagged people', () => {
    render(
      <NextIntlClientProvider locale="tr" messages={messages} timeZone="UTC">
        <UserTaggedPersonFilter
          selectedPeople={[]}
          taggedUsersMap={{}}
          isExpanded={true}
          onToggleSection={vi.fn()}
          onTogglePerson={vi.fn()}
          onClear={vi.fn()}
          filterCounts={{}}
        />
      </NextIntlClientProvider>
    );

    expect(screen.getByText(messages.Explore.FilterSidebar.empty.userTaggedPeople)).toBeInTheDocument();
  });
});
