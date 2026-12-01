import { parse } from "csv-parse/sync";
import { SaxesParser } from "saxes";
import { setTimeout as wait } from "node:timers/promises";

export const bggBatchDelayMs = 5000;
export const bggBatchSize = 20;

export type BggNode = {
  tag: string;
  attributes: Record<string, string>;
  text: string;
  children: BggNode[];
};

export function readBggCandidates(csv: string) {
  const required = ["id", "name", "yearpublished", "average", "is_expansion"];
  const records = parse(csv, {
    bom: true,
    skip_empty_lines: true,
    columns: (columns: string[]) => {
      if (required.some((name) => !columns.includes(name))) {
        throw new Error("Expected the official BoardGameGeek boardgames_ranks.csv.");
      }
      return columns;
    },
  }) as Record<string, string>[];

  if (!records.length) throw new Error("The BoardGameGeek CSV is empty.");
  const ids = new Set<number>();
  const candidates = [];
  for (const row of records) {
    const id = positiveInteger(row.id);
    const average = Number(row.average);
    if (!id || !row.name?.trim() || !["0", "1"].includes(row.is_expansion)
      || !Number.isFinite(average) || average < 0 || average > 10 || ids.has(id)) {
      throw new Error(`Invalid or repeated game row in BoardGameGeek CSV (ID ${row.id}).`);
    }
    ids.add(id);
    if (row.is_expansion === "0" && average > 7) {
      candidates.push({
        id,
        title: row.name,
        year: positiveInteger(row.yearpublished),
        rank: positiveInteger(row.rank),
        average,
      });
    }
  }
  return candidates.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.id - b.id);
}

export function parseBggItems(xml: string): Map<number, BggNode> {
  const parser = new SaxesParser();
  const stack: BggNode[] = [];
  const items = new Map<number, BggNode>();
  let sawItems = false;
  parser.on("doctype", () => { throw new Error("Unexpected document type in BoardGameGeek response."); });
  parser.on("opentag", ({ name, attributes }) => {
    if (!stack.length) sawItems = name === "items";
    const node: BggNode = { tag: name, attributes, text: "", children: [] };
    stack.at(-1)?.children.push(node);
    stack.push(node);
  });
  const appendText = (value: string) => {
    const node = stack.at(-1);
    if (node) node.text += value;
  };
  parser.on("text", appendText);
  parser.on("cdata", appendText);
  parser.on("closetag", () => {
    const node = stack.pop()!;
    if (stack.length !== 1 || node.tag !== "item") return;
    const id = positiveInteger(node.attributes.id);
    if (!id || items.has(id)) throw new Error("Missing or repeated item ID in BoardGameGeek response.");
    items.set(id, node);
  });
  parser.write(xml).close();
  if (!sawItems) throw new Error("Expected an XML item list from BoardGameGeek.");
  return items;
}

export async function fetchBggBatch(ids: number[], token: string): Promise<Map<number, BggNode>> {
  const url = new URL("https://boardgamegeek.com/xmlapi2/thing");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("stats", "1");
  url.searchParams.set("versions", "1");

  for (let attempt = 0; ; attempt++) {
    let response: Response;
    let xml: string | undefined;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 200) xml = await response.text();
    } catch (error) {
      if (attempt >= 4) throw error;
      await wait(bggBatchDelayMs * 2 ** attempt);
      continue;
    }

    if (xml !== undefined) return parseBggItems(xml);
    const retryAfter = response.headers.get("retry-after");
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403) {
      throw new Error(`BoardGameGeek denied access (HTTP ${response.status}). Check the application token and approval.`);
    }
    if (attempt >= 4 || ![202, 429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error(`BoardGameGeek returned HTTP ${response.status} for IDs ${ids.join(", ")}.`);
    }
    const retryMs = retryAfter && /^\d+$/.test(retryAfter)
      ? Number(retryAfter) * 1000
      : Date.parse(retryAfter ?? "") - Date.now();
    if (retryMs > 300_000) {
      throw new Error(`BoardGameGeek requested a longer pause (Retry-After: ${retryAfter}). Resume the import after that interval.`);
    }
    await wait(Math.max(bggBatchDelayMs * 2 ** attempt, retryMs || 0));
  }
}

export function positiveInteger(value?: string) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}

export function child(node: BggNode | undefined, tag: string) {
  return node?.children.find((value) => value.tag === tag);
}

export function children(node: BggNode | undefined, tag: string) {
  return node?.children.filter((value) => value.tag === tag) ?? [];
}

export function bggValue(node: BggNode | undefined, tag: string) {
  return child(node, tag)?.attributes.value;
}

export function bggLinks(node: BggNode, type: string) {
  return children(node, "link").flatMap(({ attributes }) => {
    const id = positiveInteger(attributes.id);
    return id && attributes.type === type && attributes.value
      ? [{ id, name: attributes.value, inbound: attributes.inbound === "true" }]
      : [];
  });
}

export function bggNames(node: BggNode) {
  const names = children(node, "name");
  return {
    title: names.find((entry) => entry.attributes.type === "primary")?.attributes.value,
    alternatives: [...new Set(names
      .filter((entry) => entry.attributes.type === "alternate")
      .map((entry) => entry.attributes.value)
      .filter(Boolean))],
  };
}

export function bggImage(node: BggNode) {
  const image = child(node, "image")?.text.trim() || child(node, "thumbnail")?.text.trim();
  if (!image) return undefined;
  try {
    const url = new URL(image.startsWith("//") ? `https:${image}` : image);
    return url.protocol === "https:" && url.hostname.endsWith(".geekdo-images.com")
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

function positiveNumber(value?: string) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

export function bggPresentation(id: number, item: BggNode) {
  const ratings = child(child(item, "statistics"), "ratings");
  return {
    id,
    year: positiveInteger(bggValue(item, "yearpublished")),
    average: positiveNumber(bggValue(ratings, "average")),
    votes: positiveInteger(bggValue(ratings, "usersrated")),
    weight: positiveNumber(bggValue(ratings, "averageweight")),
    minAge: positiveInteger(bggValue(item, "minage")),
    minTime: positiveInteger(bggValue(item, "minplaytime")),
    maxTime: positiveInteger(bggValue(item, "maxplaytime")),
    ranks: children(child(ratings, "ranks"), "rank").flatMap(({ attributes }) => {
      const rank = positiveInteger(attributes.value);
      return rank ? [{ name: attributes.friendlyname, rank }] : [];
    }),
    mechanics: bggLinks(item, "boardgamemechanic").map(({ name }) => name),
    families: bggLinks(item, "boardgamefamily").map(({ name }) => name),
    expansions: bggLinks(item, "boardgameexpansion").filter((link) => !link.inbound),
    implementations: bggLinks(item, "boardgameimplementation"),
    versions: children(child(item, "versions"), "item").flatMap((version) => {
      const versionId = positiveInteger(version.attributes.id);
      const { title } = bggNames(version);
      return versionId && title ? [{
        id: versionId,
        title,
        year: positiveInteger(bggValue(version, "yearpublished")),
        languages: bggLinks(version, "language").map(({ name }) => name),
      }] : [];
    }),
    polls: children(item, "poll").flatMap((poll) => {
      if (!positiveInteger(poll.attributes.totalvotes)) return [];
      return [{
        title: poll.attributes.title,
        groups: children(poll, "results").map((group) => ({
          name: group.attributes.numplayers,
          results: children(group, "result").map(({ attributes }) => ({
            name: attributes.value,
            votes: Number(attributes.numvotes) || 0,
          })),
        })),
      }];
    }),
  };
}
