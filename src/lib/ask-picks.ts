import type { EnrichedRecommendation } from "./types";

type Candidate = Pick<EnrichedRecommendation, "title" | "type" | "externalId">;
export function hasDetail(item: Candidate) {
  return !!item.externalId && !item.externalId.includes("-fallback-");
}

// Preserve the server's ranking. A missing cover alone never disqualifies a pick.
export function groupPicks<T extends Candidate>(items: T[], format: string) {
  const matching = items.filter(
    (item) => item.title.trim() && (format === "all" || item.type === format),
  );
  const lead = matching.findIndex(hasDetail);
  const index = lead < 0 ? 0 : lead;
  return {
    first: matching[index],
    rest: matching.filter((_, i) => i !== index),
  };
}
