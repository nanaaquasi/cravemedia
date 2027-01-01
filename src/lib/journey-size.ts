import type { JourneyItem } from "./types";
import { parseRuntimeMinutes } from "./runtime";

export const STANDARD_STOPS = 5;
export const GUIDE_STOPS = 10;

// A franchise mentioned as a comparison is not itself a request for its story arc.
const series =
  /\b(?:marvel|mcu|avengers|star\s*wars|harry potter|wizarding world|middle[- ]earth|lord of the rings|lotr|the hobbit|dc(?:eu|u)|batman|spider[- ]?man|x-men|james bond|007|fast (?:and|&) furious|mission:? impossible|jurassic (?:park|world)|planet of the apes|star trek|one piece|naruto|dragon ball|dune|the hunger games|doctor who|game of thrones|alien franchise|godzilla|pirates of the caribbean|transformers|the matrix|the chronicles of narnia)\b/i;
const guide =
  /\b(?:watch(?:ing)? order|reading order|release order|chronological|in order|timeline|saga|franchise|lead(?:ing)? (?:up )?to|before|prepare for|catch up|(?:get|getting|dive|diving) into|introduc(?:e|tion)|beginner|where to start|road to|guide|essentials?|marathon|complete|entire|all|every|from (?:the )?(?:start|beginning)|re-?watch)\b/i;
const comparison =
  /\b(?:like|similar to|inspired by|vibes? of|except|excluding|without|avoid|no|not)\s+(?:the )?["“]?$/i;

export function journeyLimit(query: string) {
  const match = series.exec(query);
  if (!match || comparison.test(query.slice(0, match.index)))
    return STANDARD_STOPS;
  const remainder = query
    .replace(series, "")
    .replace(
      /\b(the|movies?|films?|books?|shows?|series|journey|cinematic|universe)\b/gi,
      "",
    );
  return guide.test(query) || !/[a-z0-9]/i.test(remainder)
    ? GUIDE_STOPS
    : STANDARD_STOPS;
}

export function sequenceStops<
  T extends Pick<
    JourneyItem,
    "position" | "transitionToNext" | "type" | "runtime"
  >,
>(items: T[], limit: number) {
  const stops = items.slice(0, limit).map((item, i, selected) => ({
    ...item,
    position: i + 1,
    transitionToNext:
      selected[i + 1]?.position === item.position + 1
        ? item.transitionToNext
        : null,
  }));
  // A page count or per-episode runtime cannot stand in for a whole title.
  const times = stops.map((item) =>
    item.type === "movie" && !/pages?|episode/i.test(item.runtime ?? "")
      ? parseRuntimeMinutes(item.runtime)
      : null,
  );
  const minutes = times.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return {
    items: stops,
    itemCount: stops.length,
    totalRuntimeMinutes: minutes && times.every(Boolean) ? minutes : undefined,
  };
}
