'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLoginRequired } from '@/components/atoms/LoginRequiredDialog';
import { useTranslations } from 'next-intl';
import { CONTENT_EMOTIONS, type ContentEmotion } from '@/services/graphql/emotions';
import {
  getContentEmotionSummary,
  setContentEmotion,
  type EmotionSummary,
} from '@/services/emotionService';

interface EmotionReactionsProps {
  contentId: string;
}

export default function EmotionReactions({ contentId }: EmotionReactionsProps) {
  const { user } = useAuth();
  const { showLoginDialog } = useLoginRequired();
  const t = useTranslations('EmotionReactions');
  const titleId = useId();
  const [summary, setSummary] = useState<EmotionSummary>({ myEmotion: null, counts: [] });
  const [saving, setSaving] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getContentEmotionSummary(contentId)
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((error) => console.error('Could not load emotion reactions', error));
    return () => {
      active = false;
    };
  }, [contentId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const givenReactions = useMemo(
    () =>
      CONTENT_EMOTIONS.map((item) => ({
        ...item,
        count: summary.counts.find((c) => c.emotion === item.id)?.count ?? 0,
      }))
        .filter((item) => item.count > 0)
        .sort((a, b) => b.count - a.count),
    [summary.counts]
  );

  const totalCount = useMemo(
    () => givenReactions.reduce((acc, item) => acc + item.count, 0),
    [givenReactions]
  );

  const previewEmotions = useMemo(() => {
    if (givenReactions.length > 0) {
      return givenReactions.slice(0, 3);
    }
    return CONTENT_EMOTIONS.slice(0, 3).map((item) => ({ ...item, count: 0 }));
  }, [givenReactions]);

  const handleEmotion = useCallback(
    async (emotion: ContentEmotion) => {
      if (!user) {
        showLoginDialog(t('loginRequired'), window.location.pathname);
        return;
      }
      setSaving(true);
      try {
        const updated = await setContentEmotion(
          contentId,
          summary.myEmotion === emotion ? null : emotion
        );
        setSummary(updated);
      } catch (error) {
        console.error('Could not save emotion reaction', error);
      } finally {
        setSaving(false);
      }
    },
    [contentId, showLoginDialog, summary.myEmotion, t, user]
  );

  const dialog = isOpen ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-white">
              {t('title')}
            </h3>
            <p className="mt-1 text-xs text-gray-400">{t('description')}</p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close"
            className="rounded-full p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {givenReactions.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
            {givenReactions.map(({ id, emoji, count }) => {
              const isMine = summary.myEmotion === id;
              return (
                <span
                  key={id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                    isMine
                      ? 'border-violet-400/50 bg-violet-500/15 text-violet-200'
                      : 'border-white/10 bg-white/5 text-gray-200'
                  }`}
                >
                  <span aria-hidden="true">{emoji}</span>
                  <span className="tabular-nums">{count}</span>
                </span>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {CONTENT_EMOTIONS.map(({ id, emoji }) => {
            const count = summary.counts.find((item) => item.emotion === id)?.count ?? 0;
            const selected = summary.myEmotion === id;
            const label = t(`emotions.${id}`);
            const reactionLabel = t('reactionAria', { label, count });
            return (
              <button
                key={id}
                type="button"
                disabled={saving}
                aria-pressed={selected}
                aria-label={`${reactionLabel}${selected ? t('selectedSuffix') : ''}`}
                onClick={() => void handleEmotion(id)}
                className={`flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors disabled:opacity-50 ${
                  selected
                    ? 'border-violet-400/60 bg-violet-500/15 text-white'
                    : 'border-white/10 bg-neutral-900/70 text-gray-200 hover:border-white/25 hover:bg-neutral-800'
                }`}
                title={`${reactionLabel}\n${t(`descriptions.${id}`)}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 text-lg leading-none" aria-hidden="true">
                    {emoji}
                  </span>
                  <span className="truncate text-sm font-medium">{label}</span>
                </span>
                <span
                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                    count > 0 ? 'text-white/85' : 'text-white/35'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="inline-flex">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={t('title')}
        title={t('title')}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 transition-colors ${
          summary.myEmotion
            ? 'border-violet-400/50 bg-violet-500/15 hover:bg-violet-500/20'
            : 'border-white/10 bg-neutral-900/70 hover:border-white/25 hover:bg-neutral-800/80'
        }`}
      >
        <span className="flex items-center -space-x-2" aria-hidden="true">
          {previewEmotions.map(({ id, emoji }, index) => (
            <span
              key={id}
              style={{ zIndex: previewEmotions.length - index }}
              className={`relative flex h-7 w-7 items-center justify-center rounded-full border border-neutral-900 bg-neutral-800 text-sm leading-none shadow-sm ${
                totalCount === 0 ? 'opacity-75' : ''
              }`}
            >
              {emoji}
            </span>
          ))}
        </span>
        {totalCount > 0 && (
          <span className="text-xs font-semibold tabular-nums text-white/85">
            {totalCount}
          </span>
        )}
      </button>

      {typeof document !== 'undefined' && dialog ? createPortal(dialog, document.body) : null}
    </div>
  );
}
