'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Tag, Users, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FormTagsInput } from '@/components/atoms/FormTagsInput';
import { UserSearchInput } from '@/components/molecules/UserSearchInput';
import { getCustomTaggedUser, type TaggedUserSuggestion } from '@/lib/log-suggestions';
import { useLogSuggestions } from '../../hooks/useLogSuggestions';

const WITH_PREFIX = 'with:';

interface QuickTagsEditorProps {
  userTags: string[];
  userTaggedUsers: TaggedUserSuggestion[];
  onSave: (tags: string[], taggedUserIds: string[]) => Promise<void>;
  onGlobalUpdate?: () => void | Promise<void>;
}

function extractPlainTags(userTags: string[]): string[] {
  return userTags.filter((tag) => !tag.startsWith(WITH_PREFIX));
}

function extractSelectedUsers(
  userTags: string[],
  userTaggedUsers: TaggedUserSuggestion[]
): TaggedUserSuggestion[] {
  return [
    ...userTaggedUsers.filter((user) => typeof user === 'object' && user.id && user.username),
    ...userTags.map(getCustomTaggedUser).filter((user) => user !== null),
  ];
}

const QuickTagsEditor: React.FC<QuickTagsEditorProps> = ({
  userTags,
  userTaggedUsers,
  onSave,
  onGlobalUpdate,
}) => {
  const tLog = useTranslations('AddLogDialog');
  const tActions = useTranslations('UserContentActions');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftUsers, setDraftUsers] = useState<TaggedUserSuggestion[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { availableTags, previousTaggedUsers, rememberSuggestedTags, rememberSuggestedUsers } =
    useLogSuggestions(isOpen);

  const plainTags = useMemo(() => extractPlainTags(userTags), [userTags]);
  const selectedUsers = useMemo(
    () => extractSelectedUsers(userTags, userTaggedUsers),
    [userTags, userTaggedUsers]
  );

  const totalCount = plainTags.length + selectedUsers.length;

  const openDialog = () => {
    setDraftTags(plainTags);
    setDraftUsers(selectedUsers);
    setSaveError(null);
    setIsOpen(true);
  };

  const closeDialog = useCallback(() => {
    if (isSaving) return;
    setIsOpen(false);
    setSaveError(null);
  }, [isSaving]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDialog();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeDialog]);

  const handleTagsChange = (value: string): void => {
    const tags = value
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    setDraftTags(tags);
    rememberSuggestedTags(tags);
  };

  const handleUserAdd = (user: TaggedUserSuggestion): void => {
    setDraftUsers((previous) => {
      if (
        previous.some(
          (item) => item.id === user.id || item.username.toLowerCase() === user.username.toLowerCase()
        )
      ) {
        return previous;
      }
      return [...previous, user];
    });
    rememberSuggestedUsers([user]);
  };

  const handleUserRemove = (userId: string): void => {
    setDraftUsers((previous) => previous.filter((user) => user.id !== userId));
  };

  const handleSave = async (): Promise<void> => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const customTags = draftUsers
        .filter((user) => user.isCustom)
        .map((user) => `${WITH_PREFIX}${user.username.trim()}`);
      const registeredIds = draftUsers.filter((user) => !user.isCustom).map((user) => user.id);

      await onSave(Array.from(new Set([...draftTags, ...customTags])), registeredIds);
      setIsOpen(false);
    } catch (error) {
      setSaveError(
        error instanceof Error && error.message
          ? error.message
          : tActions('quickTags.saveFailed')
      );
    } finally {
      setIsSaving(false);
    }
  };

  const dialog = isOpen ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeDialog();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-tags-dialog-title"
        className="w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-neutral-800/80 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/15 text-violet-300">
              <Tag size={18} aria-hidden="true" />
            </div>
            <div>
              <h3 id="quick-tags-dialog-title" className="text-base font-bold text-white">
                {tActions('quickTags.dialogTitle')}
              </h3>
              <p className="mt-0.5 text-xs text-neutral-400">
                {tActions('quickTags.dialogSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            disabled={isSaving}
            aria-label={tActions('quickTags.close')}
            className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
            <FormTagsInput
              label={tLog('tags')}
              name="quick-tags"
              value={draftTags.join(', ')}
              onChange={handleTagsChange}
              placeholder={tLog('tagsPlaceholder')}
              suggestedTags={availableTags}
              onGlobalDelete={onGlobalUpdate}
            />
          </div>

          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
            <label className="mb-2 flex items-center gap-1.5 text-sm font-medium text-neutral-400">
              <Users size={15} className="text-neutral-500" aria-hidden="true" />
              {tLog('withWho')}
            </label>
            <UserSearchInput
              selectedUsers={draftUsers}
              previousTaggedUsers={previousTaggedUsers}
              allowCustom={true}
              onUserAdd={handleUserAdd}
              onUserRemove={handleUserRemove}
              onGlobalDelete={onGlobalUpdate}
            />
          </div>

          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-red-800/80 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200"
            >
              {saveError}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-800/80 bg-neutral-900/30 px-6 py-4">
          <span className="text-xs text-neutral-400">
            {tActions('quickTags.summary', {
              tagCount: draftTags.length,
              userCount: draftUsers.length,
            })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeDialog}
              disabled={isSaving}
              className="rounded-xl border border-neutral-700 bg-neutral-800 px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-700 hover:text-white disabled:opacity-50"
            >
              {tLog('cancel')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-100 px-4 py-2 text-sm font-semibold text-neutral-900 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-neutral-300"
            >
              {isSaving ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  {tLog('saving')}
                </>
              ) : (
                <>
                  <Check size={15} aria-hidden="true" />
                  {tLog('save')}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={openDialog}
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900/70 px-2.5 py-1 text-[11px] font-medium text-neutral-300 transition-colors hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-violet-200"
      >
        <Tag size={12} aria-hidden="true" />
        <span>{totalCount > 0 ? tActions('quickTags.editButton') : tActions('quickTags.addButton')}</span>
        {totalCount > 0 && (
          <span className="rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-violet-300">
            {totalCount}
          </span>
        )}
      </button>

      {dialog && (typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog)}
    </>
  );
};

export default QuickTagsEditor;
