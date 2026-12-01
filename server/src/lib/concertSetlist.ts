export interface ConcertSetlistRow {
  order: number;
  title: string;
  note?: string | null;
  isEncore?: boolean;
}

export function normalizeConcertSetlist(
  raw: unknown,
  strict = false,
): ConcertSetlistRow[] {
  if (!Array.isArray(raw)) {
    if (strict && raw !== undefined && raw !== null) {
      throw new Error("Setlist must be an array");
    }
    return [];
  }

  const normalized: ConcertSetlistRow[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      if (strict) throw new Error("Invalid setlist item");
      continue;
    }
    const row = entry as Record<string, unknown>;
    const rawTitle = typeof row.title === "string" ? row.title.trim() : "";
    const rawNote = typeof row.note === "string" ? row.note.trim() : "";
    const isEncore = Boolean(row.isEncore);

    if (!rawTitle) {
      if (strict && (rawNote || isEncore)) {
        throw new Error("Setlist item title is required");
      }
      continue;
    }

    const item: ConcertSetlistRow = {
      order: normalized.length + 1,
      title: rawTitle,
    };
    if (rawNote) item.note = rawNote;
    if (isEncore) item.isEncore = true;
    normalized.push(item);
  }

  return normalized;
}

export function readConcertSetlist(raw: unknown): ConcertSetlistRow[] | null {
  if (!Array.isArray(raw)) return null;
  return normalizeConcertSetlist(raw, false);
}
