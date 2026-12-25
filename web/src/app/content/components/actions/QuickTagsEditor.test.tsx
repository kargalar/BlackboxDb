import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import QuickTagsEditor from './QuickTagsEditor';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

vi.mock('../../hooks/useLogSuggestions', () => ({
  useLogSuggestions: () => ({
    availableTags: ['IMAX', 'Cinema'],
    previousTaggedUsers: [{ id: 'u2', username: 'ayse' }],
    rememberSuggestedTags: vi.fn(),
    rememberSuggestedUsers: vi.fn(),
  }),
}));

vi.mock('@/components/atoms/FormTagsInput', () => ({
  FormTagsInput: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <input
      aria-label="tags-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

vi.mock('@/components/molecules/UserSearchInput', () => ({
  UserSearchInput: ({
    selectedUsers,
    onUserAdd,
    onUserRemove,
  }: {
    selectedUsers: Array<{ id: string; username: string; isCustom?: boolean }>;
    onUserAdd: (user: { id: string; username: string; isCustom?: boolean }) => void;
    onUserRemove: (id: string) => void;
  }) => (
    <div>
      <div data-testid="selected-users">
        {selectedUsers.map((u) => (
          <button key={u.id} type="button" onClick={() => onUserRemove(u.id)}>
            remove-{u.username}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onUserAdd({ id: 'u2', username: 'ayse' })}
      >
        add-registered-user
      </button>
      <button
        type="button"
        onClick={() => onUserAdd({ id: 'custom-1', username: 'Mehmet', isCustom: true })}
      >
        add-custom-user
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('QuickTagsEditor', () => {
  it('renders add trigger when no tags or users exist and opens dialog on click', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickTagsEditor userTags={[]} userTaggedUsers={[]} onSave={onSave} />);

    const trigger = screen.getByRole('button', { name: 'quickTags.addButton' });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('quickTags.dialogTitle')).toBeInTheDocument();
  });

  it('shows edit trigger with total count when tags and users exist', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <QuickTagsEditor
        userTags={['IMAX', 'with:Ali']}
        userTaggedUsers={[{ id: 'u1', username: 'zeynep' }]}
        onSave={onSave}
      />
    );

    const trigger = screen.getByRole('button', { name: /quickTags\.editButton/ });
    expect(trigger).toHaveTextContent('3');
  });

  it('edits draft in dialog and persists only when Save is clicked', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <QuickTagsEditor
        userTags={['IMAX']}
        userTaggedUsers={[{ id: 'u1', username: 'zeynep' }]}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /quickTags\.editButton/ }));

    fireEvent.change(screen.getByLabelText('tags-input'), {
      target: { value: 'IMAX, Cinema' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'add-registered-user' }));
    fireEvent.click(screen.getByRole('button', { name: 'add-custom-user' }));

    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(['IMAX', 'Cinema', 'with:Mehmet'], ['u1', 'u2']);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('discards draft edits when Cancel or Escape is used', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuickTagsEditor userTags={['IMAX']} userTaggedUsers={[]} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: /quickTags\.editButton/ }));
    fireEvent.change(screen.getByLabelText('tags-input'), { target: { value: 'Changed' } });
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quickTags\.editButton/ }));
    expect(screen.getByLabelText('tags-input')).toHaveValue('IMAX');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows an error alert and stays open when onSave rejects', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network failed'));
    render(<QuickTagsEditor userTags={['IMAX']} userTaggedUsers={[]} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: /quickTags\.editButton/ }));
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Network failed');
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
