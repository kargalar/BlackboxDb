import { useTranslations as useUiTranslations } from 'next-intl';
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { removeTagFromAllLogs, renameTagInAllLogs } from '@/services/userContentService';
import { rememberTags } from '@/lib/log-suggestions';

interface FormTagsInputProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  suggestedTags?: string[];
  onGlobalDelete?: () => void;
}

export function FormTagsInput({
  label,
  name,
  value,
  onChange,
  placeholder = 'Virgülle ayırarak birden fazla ekleyebilirsiniz',
  error,
  suggestedTags = [],
  onGlobalDelete,
}: FormTagsInputProps) {
  const translateUi = useUiTranslations('Ui');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [currentInput, setCurrentInput] = useState('');
  const [hiddenTags, setHiddenTags] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];

    try {
      const storedTags: unknown = JSON.parse(localStorage.getItem('bb_hidden_tags') ?? '[]');
      return Array.isArray(storedTags)
        ? storedTags.filter((tag): tag is string => typeof tag === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // String'ten array'e çevir
  const parsedTags = value
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const [renamedTags, setRenamedTags] = useState<string[]>([]);

  const suggestedChips = useMemo(() => {
    const visibleSuggestedTags = [...suggestedTags, ...renamedTags].filter(
      (tag) => !hiddenTags.includes(tag)
    );
    return visibleSuggestedTags.filter((tag) => !parsedTags.includes(tag));
  }, [suggestedTags, renamedTags, hiddenTags, parsedTags]);

  const filteredSuggestions = useMemo(() => {
    const normalizedInput = currentInput.trim().toLowerCase();
    if (normalizedInput.length === 0) return [];

    return suggestedChips.filter((tag) => tag.toLowerCase().includes(normalizedInput));
  }, [currentInput, suggestedChips]);

  // Click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const addTag = (tag: string) => {
    const cleanTag = tag.trim();
    if (!cleanTag || parsedTags.includes(cleanTag)) {
      return;
    }
    const newTags = [...parsedTags, cleanTag];
    onChange(newTags.join(', '));
    setCurrentInput('');
    setShowSuggestions(false);
    // Focus input
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const removeTag = (index: number) => {
    const newTags = parsedTags.filter((_, i) => i !== index);
    onChange(newTags.join(', '));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setShowSuggestions(true);
    // Virgül yazıldığında, yeni etiketi otomatik ekle
    if (val.includes(',')) {
      const parts = val.split(',');
      const newTag = parts[0].trim();
      if (newTag) {
        addTag(newTag);
      }
    } else {
      setCurrentInput(val);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (currentInput.trim()) {
        addTag(currentInput.trim());
      }
    }
  };

  const handleSuggestionClick = (tag: string) => {
    addTag(tag);
  };

  const handleHideTag = async (e: React.MouseEvent, tag: string) => {
    e.stopPropagation(); // addTag çalışmasın
    if (
      !window.confirm(
        translateUi("value1_etiketini_tum_gecmis_loglarinizdan_tamamen_3c33401", { value1: String(tag) })
      )
    ) {
      return;
    }

    const newHidden = [...hiddenTags, tag];
    setHiddenTags(newHidden);
    try {
      localStorage.setItem('bb_hidden_tags', JSON.stringify(newHidden));
      // Sunucudan da tamamen sil
      await removeTagFromAllLogs({ tag });
      onGlobalDelete?.();
    } catch (err) {
      console.error('Etiket silinirken hata:', err);
    }
  };

  const handleRenameTag = async (e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    const input = window.prompt(`"${tag}" etiketinin yeni adı:`, tag);
    const newTag = input?.trim();
    if (!newTag || newTag === tag || newTag.startsWith('with:')) return;

    try {
      const { success } = await renameTagInAllLogs(tag, newTag);
      if (!success) return;
      const newHidden = [...hiddenTags, tag];
      setHiddenTags(newHidden);
      localStorage.setItem('bb_hidden_tags', JSON.stringify(newHidden));
      if (rememberTags([newTag]).includes(newTag)) {
        setRenamedTags((previous) => [...previous, newTag]);
      }
      onGlobalDelete?.();
    } catch (err) {
      console.error('Etiket yeniden adlandırılırken hata:', err);
    }
  };

  return (
    <div className="w-full relative" ref={wrapperRef}>
      {label && (
        <label htmlFor={name} className="block text-sm font-medium text-neutral-400 mb-2">
          {label}
        </label>
      )}

      <div className="relative">
        {/* Ekli Etiketleri Göster */}
        {parsedTags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {parsedTags.map((tag, index) => (
              <div
                key={index}
                className="inline-flex flex-row items-center gap-1.5 bg-surface-raised border border-[#2d323b] rounded-full px-2.5 py-1"
              >
                <div className="w-4 h-4 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-[10px] font-bold">
                  #
                </div>
                <span className="text-xs text-violet-300">{tag}</span>
                <button
                  type="button"
                  onClick={() => removeTag(index)}
                  className="text-neutral-500 hover:text-red-400 ml-1"
                  title={translateUi("etiketleri_sil_31e31e7")}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={inputRef}
          id={name}
          name={name}
          type="text"
          value={currentInput}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggestions(true)}
          placeholder={placeholder}
          className={`w-full bg-surface-raised border border-[#2d323b] rounded-lg px-4 py-2 text-sm text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-violet-500/50 focus:bg-surface-hover transition-all duration-200 ${
            error ? 'border-red-500/50 focus:border-red-500/50' : ''
          }`}
        />

        {/* Yazarken Eşleşen Etiketler Dropdown */}
        {showSuggestions && currentInput.trim().length > 0 && filteredSuggestions.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-surface-raised border border-[#2d323b] rounded-lg shadow-xl overflow-hidden shadow-black/50">
            <div className="px-4 py-2 text-xs font-semibold text-neutral-500 bg-neutral-900/50 border-b border-[#2d323b]">
              {translateUi("eslesen_etiketler_219d0f1")}
            </div>
            <ul className="max-h-48 overflow-y-auto">
              {filteredSuggestions.map((tag, index) => (
                <li
                  key={index}
                  onClick={() => handleSuggestionClick(tag)}
                  className="group flex flex-row items-center justify-between px-4 py-2 hover:bg-white/5 cursor-pointer transition-colors border-b border-[#2d323b] last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-violet-500/20 flex items-center justify-center text-xs font-bold text-violet-400">
                      #
                    </div>
                    <span className="text-sm font-medium text-neutral-200">{tag}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleHideTag(e, tag)}
                    title={translateUi("etiketi_tamamen_sil_8d907ec")}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-[#ef4444] hover:bg-[#ef4444]/10 rounded transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Textfield Altında Gösterilen Öneri Chip'leri */}
        {suggestedChips.length > 0 && (
          <div className="mt-2.5">
            <span className="block text-xs text-neutral-400 font-medium mb-1.5">
              {translateUi("onerilen_etiketler_3d06aa3")}
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
              {suggestedChips.map((tag) => (
                <div
                  key={tag}
                  className="group inline-flex items-center gap-1.5 bg-surface-raised hover:bg-violet-950/40 border border-[#2d323b] hover:border-violet-500/40 rounded-full px-2.5 py-1 text-xs text-neutral-300 hover:text-violet-200 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => addTag(tag)}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                    title={translateUi("value1_etiketini_ekle_380d3ef", { value1: String(tag) })}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-[9px] font-bold">
                      #
                    </span>
                    <span>{tag}</span>
                    <span className="text-[10px] text-neutral-500 group-hover:text-violet-300 font-bold">
                      +
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleRenameTag(e, tag)}
                    title={translateUi("etiketi_yeniden_adlandir_ac48f71")}
                    className="text-[11px] text-neutral-500 hover:text-violet-300"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleHideTag(e, tag)}
                    title={translateUi("etiketi_tamamen_sil_8d907ec")}
                    className="text-neutral-500 hover:text-red-400"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-500/80 mt-2">{error}</p>}
    </div>
  );
}
