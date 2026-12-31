import { cleanAndParseJSON } from "./ai-utils";
import type { AIRecommendation, AIResponse } from "./types";

// Claude can also return named objects. Normalize both forms before enrichment.
export function parseCompactList(text: string): AIResponse {
  const data = cleanAndParseJSON<AIResponse>(text);
  if (!Array.isArray(data.items)) throw new Error("Missing recommendation items");
  const items: AIRecommendation[] = [];
  for (const row of data.items) {
    if (!row) continue;
    const item = Array.isArray(row) ? {
      title: row[0], creator: row[1], year: row[2], type: row[3],
      description: row[4], genres: row[5], ratingScore: row[6], popularityScore: row[7],
    } : row;
    if (typeof item.title !== "string" || !item.title.trim() ||
        typeof item.creator !== "string" || !Number.isInteger(item.year) ||
        !["movie", "tv", "book", "anime"].includes(item.type) ||
        typeof item.description !== "string" || !Array.isArray(item.genres) ||
        !item.genres.every((genre: unknown) => typeof genre === "string")) continue;
    items.push({
      ...item,
      ratingScore: Number.isFinite(item.ratingScore) ? item.ratingScore : undefined,
      popularityScore: Number.isFinite(item.popularityScore) ? item.popularityScore : undefined,
    });
  }
  if (data.items.length && !items.length) throw new Error("Malformed recommendations");
  return { ...data, items };
}
