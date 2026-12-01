import { Prisma } from "@prisma/client";
import { normalizeReleaseDate } from "./contentReleases";
import { inferNormalizedContentStatus } from "./contentStatus";
import { slugify } from "./slugUtils";
import { linkCompanies, linkGenres, saveImages } from "../resolvers/admin/AdminContentHelpers";
import {
  bggImage, bggLinks, bggNames, bggValue, child, positiveInteger, type BggNode,
} from "./boardGameGeek";

export const existingBoardGameSelect = {
  id: true, title: true, originalTitle: true, alternativeTitles: true, releaseDate: true,
} satisfies Prisma.ContentSelect;

type ExistingBoardGame = Prisma.ContentGetPayload<{ select: typeof existingBoardGameSelect }>;

function titleKey(title: string) {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export function indexBoardGameTitles<T>(entries: T[], titlesFor: (entry: T) => (string | null)[]) {
  const index = new Map<string, Set<T>>();
  for (const entry of entries) {
    for (const title of titlesFor(entry)) {
      const key = titleKey(title ?? "");
      if (!key) continue;
      const matches = index.get(key) ?? new Set();
      matches.add(entry);
      index.set(key, matches);
    }
  }
  return index;
}

export function matchBggGame(
  names: string[],
  year: number | undefined,
  catalog: Map<string, Set<ExistingBoardGame>>,
  candidateTitles: Map<string, Set<{ id: number }>>,
  id: number,
) {
  const primaryMatches = catalog.get(titleKey(names[0]));
  const related = new Set(names.flatMap((name) => [...(catalog.get(titleKey(name)) ?? [])]));
  const eligible = [...related].filter((entry) =>
    !year || !entry.releaseDate || entry.releaseDate.getUTCFullYear() === year,
  );
  const exactYear = eligible.filter((entry) => year && entry.releaseDate?.getUTCFullYear() === year);
  const matches = exactYear.length ? exactYear : eligible;
  const primary = matches.filter((entry) => primaryMatches?.has(entry));
  const best = primary.length ? primary : matches;
  if (!best.length) return undefined;

  const [match] = best;
  const ambiguousYear = (!match.releaseDate || !year) && names.some((name) =>
    [...(candidateTitles.get(titleKey(name)) ?? [])].some((other) => other.id !== id)
    && catalog.get(titleKey(name))?.has(match),
  );
  if (best.length !== 1 || ambiguousYear) {
    throw new Error(`Ambiguous Blackbox matches for BGG ${id}: ${best.map(({ id }) => id).join(", ")}. Check titles and years before resuming.`);
  }
  return match;
}

async function linkCredits(
  tx: Prisma.TransactionClient,
  contentId: string,
  contentTypeId: number,
  item: BggNode,
) {
  for (const [type, label] of [["boardgamedesigner", "Designer"], ["boardgameartist", "Artist"]]) {
    const people = bggLinks(item, type);
    if (!people.length) continue;
    const role = await tx.personRole.findFirst({ where: { label, contentTypeId } })
      ?? await tx.personRole.create({ data: { label, contentTypeId } });
    for (const [creditOrder, person] of people.entries()) {
      const linked = await tx.contentPerson.findFirst({
        where: {
          contentId,
          OR: [{ personRoleId: role.id }, { role: { equals: label, mode: "insensitive" } }],
          person: { name: { equals: person.name, mode: "insensitive" } },
        },
      });
      if (linked) continue;
      const personId = `bgg-person-${person.id}`;
      await tx.person.upsert({
        where: { id: personId },
        create: { id: personId, name: person.name },
        update: {},
      });
      await tx.contentPerson.create({
        data: { contentId, personId, personRoleId: role.id, role: label.toLowerCase(), job: label, creditOrder },
      });
    }
  }
}

export async function importBggGame(
  tx: Prisma.TransactionClient,
  contentTypeId: number,
  publisherRoleId: number,
  id: number,
  item: BggNode,
  match?: ExistingBoardGame,
) {
  const imported = await tx.boardGameGeekEntry.findUnique({ where: { bggId: id } });
  if (imported) return "skipped";
  if (item.attributes.type !== "boardgame") return "skipped-type";

  const { title, alternatives } = bggNames(item);
  if (!title || title.length > 255) throw new Error(`Invalid BoardGameGeek title (ID ${id}).`);
  const existing = match && await tx.content.findUnique({
    where: { id: match.id },
    include: {
      boardGameGeek: { select: { bggId: true } },
      images: { where: { type: "poster" }, select: { id: true }, take: 1 },
    },
  });
  if (existing?.isDeleted) return "skipped-deleted";
  if (match && (!existing || existing.contentTypeId !== contentTypeId || existing.boardGameGeek)) {
    throw new Error(`Blackbox entry ${match.id} changed during the import. Resume to resolve the current catalog.`);
  }
  const unlocked = (...fields: string[]) => !fields.some((field) => existing?.lockedFields.includes(field));
  const sourceYear = bggValue(item, "yearpublished") ?? "";
  const year = /^\d{4}$/.test(sourceYear) ? normalizeReleaseDate(sourceYear) : undefined;
  const releaseDate = year ? new Date(`${year}-01-01T00:00:00Z`) : undefined;
  const description = child(item, "description")?.text.trim() || undefined;
  const minPlayers = existing?.minPlayers ?? positiveInteger(bggValue(item, "minplayers"));
  const maxPlayers = existing?.maxPlayers ?? positiveInteger(bggValue(item, "maxplayers"));
  const fitsPlayerRange = !minPlayers || !maxPlayers || minPlayers <= maxPlayers;
  const sourceUrl = `https://boardgamegeek.com/boardgame/${id}`;
  const altTitles = [...new Set([...(existing?.alternativeTitles ?? []), title, ...alternatives])]
    .filter((name) => name !== (existing?.title ?? title));
  const changes = {
    originalTitle: existing?.originalTitle == null && unlocked("originalTitle") ? (existing?.title ?? title) : undefined,
    description: existing?.description == null && unlocked("description") ? description : undefined,
    alternativeTitles: unlocked("alternativeTitles") ? altTitles : undefined,
    releaseDate: existing?.releaseDate == null && unlocked("releaseDate") ? releaseDate : undefined,
    releases: existing?.releases == null && existing?.releaseDate == null && year && unlocked("releases", "releaseDate")
      ? [{ date: year }] : undefined,
    minPlayers: existing?.minPlayers == null && unlocked("minPlayers") && fitsPlayerRange ? minPlayers : undefined,
    maxPlayers: existing?.maxPlayers == null && unlocked("maxPlayers") && fitsPlayerRange ? maxPlayers : undefined,
    runtime: existing?.runtime == null && unlocked("runtime")
      ? positiveInteger(bggValue(item, "playingtime")) ?? positiveInteger(bggValue(item, "maxplaytime"))
      : undefined,
    infoLink: existing?.infoLink == null && unlocked("infoLink") ? sourceUrl : undefined,
  };

  let contentId: string;
  if (existing) {
    contentId = existing.id;
    await tx.content.update({ where: { id: contentId }, data: changes });
  } else {
    const slug = slugify(title);
    const collision = await tx.content.findUnique({ where: { id: slug }, select: { id: true } });
    contentId = collision ? `${slug}-bgg-${id}` : slug;
    await tx.content.create({
      data: {
        ...changes,
        id: contentId,
        contentTypeId,
        title,
        status: releaseDate ? inferNormalizedContentStatus({ contentTypeId, releaseDate }) : "finished",
      },
    });
  }

  const poster = bggImage(item);
  if (poster && !existing?.posterImageId && !existing?.images.length && unlocked("posterUrl", "images")) {
    await saveImages(tx, contentId, poster, undefined, false, undefined, true);
  }
  if (unlocked("genres")) {
    await linkGenres(tx, contentId, bggLinks(item, "boardgamecategory").map(({ name }) => ({ name })), contentTypeId);
  }
  if (unlocked("people", "crew")) await linkCredits(tx, contentId, contentTypeId, item);
  if (unlocked("companies")) {
    const publishers = bggLinks(item, "boardgamepublisher")
      .map(({ name }) => ({ name, companyRoleId: publisherRoleId }));
    await linkCompanies(tx, contentId, publishers);
  }

  await tx.boardGameGeekEntry.create({ data: { bggId: id, contentId, details: item } });
  return existing ? "linked" : "created";
}
