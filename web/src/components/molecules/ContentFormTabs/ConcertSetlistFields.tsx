'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowDown, ArrowUp, ListPlus, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AddContentFormData } from '@/app/add-content/types';
import type { ConcertSetlistItem } from '@/lib/concertSetlist';

interface ConcertSetlistFieldsProps {
  formData: AddContentFormData;
  setFormData: Dispatch<SetStateAction<AddContentFormData>>;
}

function reindexSetlist(items: ConcertSetlistItem[]): ConcertSetlistItem[] {
  return items.map((item, idx) => ({
    ...item,
    order: idx + 1,
  }));
}

export function ConcertSetlistFields({ formData, setFormData }: ConcertSetlistFieldsProps) {
  const t = useTranslations('Concerts');
  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newIsEncore, setNewIsEncore] = useState(false);
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const items = formData.setlist ?? [];

  const updateSetlist = (next: ConcertSetlistItem[]) => {
    setFormData((prev) => ({ ...prev, setlist: reindexSetlist(next) }));
  };

  const handleAddTrack = () => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    updateSetlist([
      ...items,
      {
        order: items.length + 1,
        title: trimmed,
        note: newNote.trim() || null,
        isEncore: newIsEncore,
      },
    ]);
    setNewTitle('');
    setNewNote('');
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateSetlist(copy);
  };

  const handleBulkApply = () => {
    const lines = bulkText.split(/\r?\n/);
    let encoreMode = false;
    const parsed: ConcertSetlistItem[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (
        lower === '---' ||
        lower === 'encore' ||
        lower === '[encore]' ||
        lower === 'encore:' ||
        lower === 'bis' ||
        lower === '[bis]' ||
        lower === 'bis:'
      ) {
        encoreMode = true;
        continue;
      }

      const inlineEncore = /\[(encore|bis)\]\s*$/i.test(line);
      const cleanedTitle = line
        .replace(/^\d+[.)\-:\s]+/, '')
        .replace(/\[(encore|bis)\]\s*$/i, '')
        .trim();

      if (!cleanedTitle) continue;
      parsed.push({
        order: items.length + parsed.length + 1,
        title: cleanedTitle,
        note: null,
        isEncore: encoreMode || inlineEncore,
      });
    }

    if (parsed.length > 0) {
      updateSetlist([...items, ...parsed]);
    }
    setBulkText('');
    setShowBulkPaste(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('setlistHint')}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowBulkPaste((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-300 hover:bg-violet-500/20 transition-colors"
        >
          <ListPlus className="w-4 h-4" />
          {t('bulkPaste')}
        </button>
      </div>

      {showBulkPaste && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-4 space-y-3">
          <label className="block text-xs font-medium text-violet-200">{t('bulkPasteHint')}</label>
          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={6}
            placeholder={t('bulkPastePlaceholder')}
            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkText('');
                setShowBulkPaste(false);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={handleBulkApply}
              disabled={!bulkText.trim()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {t('applyBulkPaste')}
            </button>
          </div>
        </div>
      )}

      {/* Add single track */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-surface-panel p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              {t('trackTitle')}
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTrack();
                }
              }}
              placeholder={t('trackTitlePlaceholder')}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              {t('trackNote')}
            </label>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTrack();
                }
              }}
              placeholder={t('trackNotePlaceholder')}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3 flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newIsEncore}
                onChange={(e) => setNewIsEncore(e.target.checked)}
                className="rounded border-gray-600 bg-gray-800 text-amber-500 focus:ring-amber-500"
              />
              {t('encore')}
            </label>
            <button
              type="button"
              onClick={handleAddTrack}
              disabled={!newTitle.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {t('addTrack')}
            </button>
          </div>
        </div>
      </div>

      {/* Existing tracks */}
      {items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div
              key={`${idx}-${item.order ?? idx}`}
              className={`flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-xl border p-3 ${
                item.isEncore
                  ? 'border-amber-500/30 bg-amber-950/15'
                  : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/60'
              }`}
            >
              <span className="w-7 text-center text-xs font-bold text-gray-400">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={item.title}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], title: e.target.value };
                  updateSetlist(copy);
                }}
                className="flex-1 min-w-[160px] rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-2.5 py-1.5 text-sm text-gray-900 dark:text-white focus:border-violet-500 focus:outline-none"
              />
              <input
                type="text"
                value={item.note ?? ''}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], note: e.target.value || null };
                  updateSetlist(copy);
                }}
                placeholder={t('trackNotePlaceholder')}
                className="w-full sm:w-44 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-2.5 py-1.5 text-xs text-gray-700 dark:text-gray-300 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], isEncore: !copy[idx].isEncore };
                  updateSetlist(copy);
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium border transition-colors ${
                  item.isEncore
                    ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                    : 'border-gray-700 text-gray-400 hover:text-white'
                }`}
                title={t('encore')}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t('encore')}
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded hover:bg-gray-800 text-gray-400 hover:text-white disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === items.length - 1}
                  className="p-1.5 rounded hover:bg-gray-800 text-gray-400 hover:text-white disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSetlist(items.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded hover:bg-red-900/40 text-red-400 hover:text-red-300"
                  aria-label="Remove track"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-700 p-6 text-center text-sm text-gray-400">
          {t('emptySetlist')}
        </div>
      )}
    </div>
  );
}

