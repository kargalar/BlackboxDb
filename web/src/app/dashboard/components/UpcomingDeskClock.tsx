'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations as useUiTranslations } from 'next-intl';
import { formattingLocale } from '@/i18n/locales';
import { getCountdownParts } from '@/lib/date-utils';

interface UpcomingDeskClockProps {
  releaseDate?: string | null;
  now: Date;
  waitingCount?: number;
}

type CountdownUnit = 'day' | 'hour' | 'minute' | 'second';

function formatShortUnit(locale: string, unit: CountdownUnit): string {
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
    }).formatToParts(2);
    const unitPart = parts.find((part) => part.type === 'unit')?.value?.trim();
    if (unitPart) {
      return unitPart.replace(/\.$/, '');
    }
  } catch {
    // Fallback below
  }

  const fallbacks: Record<CountdownUnit, string> = {
    day: 'd',
    hour: 'h',
    minute: 'm',
    second: 's',
  };
  return fallbacks[unit];
}

function padTwo(value: number): string {
  return value.toString().padStart(2, '0');
}

export default function UpcomingDeskClock({
  releaseDate,
  now,
  waitingCount = 0,
}: UpcomingDeskClockProps) {
  const locale = formattingLocale(useLocale());
  const translateUi = useUiTranslations('Ui');

  const unitLabels = useMemo(
    () => ({
      day: formatShortUnit(locale, 'day'),
      hour: formatShortUnit(locale, 'hour'),
      minute: formatShortUnit(locale, 'minute'),
      second: formatShortUnit(locale, 'second'),
    }),
    [locale]
  );

  if (!releaseDate) return null;

  const countdown = getCountdownParts(releaseDate, now);
  if (!countdown) return null;

  const isSoon = !countdown.isReleased && countdown.days <= 3;

  let primaryValue = '00';
  let primaryLabel = unitLabels.day;
  let secondaryValue = '00';
  let secondaryLabel = unitLabels.hour;

  if (!countdown.isReleased) {
    if (countdown.days > 0) {
      primaryValue = countdown.days >= 100 ? String(countdown.days) : padTwo(countdown.days);
      primaryLabel = unitLabels.day;
      secondaryValue = padTwo(countdown.hours);
      secondaryLabel = unitLabels.hour;
    } else if (countdown.hours > 0) {
      primaryValue = padTwo(countdown.hours);
      primaryLabel = unitLabels.hour;
      secondaryValue = padTwo(countdown.minutes);
      secondaryLabel = unitLabels.minute;
    } else {
      primaryValue = padTwo(countdown.minutes);
      primaryLabel = unitLabels.minute;
      secondaryValue = padTwo(countdown.seconds);
      secondaryLabel = unitLabels.second;
    }
  }

  return (
    <div
      className="upcoming-desk-clock mt-2"
      data-state={countdown.isReleased ? 'released' : isSoon ? 'soon' : 'default'}
    >
      {countdown.isReleased ? (
        <div className="upcoming-flip-tile upcoming-flip-tile-released">
          <span className="upcoming-flip-seam" aria-hidden="true" />
          <span className="upcoming-flip-released-text">{translateUi('released_35d9bc5')}</span>
        </div>
      ) : (
        <div className="upcoming-desk-clock-digits" aria-live="off">
          <div className="upcoming-flip-unit">
            <div className="upcoming-flip-tile">
              <span className="upcoming-flip-seam" aria-hidden="true" />
              <span className="upcoming-flip-number">{primaryValue}</span>
            </div>
            <span className="upcoming-flip-label">{primaryLabel}</span>
          </div>

          <span className="upcoming-desk-clock-colon" aria-hidden="true">
            :
          </span>

          <div className="upcoming-flip-unit">
            <div className="upcoming-flip-tile">
              <span className="upcoming-flip-seam" aria-hidden="true" />
              <span className="upcoming-flip-number">{secondaryValue}</span>
            </div>
            <span className="upcoming-flip-label">{secondaryLabel}</span>
          </div>
        </div>
      )}

      {waitingCount > 0 && (
        <span
          className="upcoming-desk-clock-waiting"
          title={translateUi('value1_waiting_5edad48', { value1: String(waitingCount) })}
        >
          <span className="opacity-60" aria-hidden="true">
            👤
          </span>
          <span>{waitingCount}</span>
        </span>
      )}
    </div>
  );
}
