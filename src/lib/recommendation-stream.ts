import type { EnrichedRecommendation, JourneyResponse, RecommendationResponse } from "./types";

export const STREAM_TYPE = "application/x-ndjson";
type Result = RecommendationResponse | JourneyResponse;
export type PickPreview = Pick<EnrichedRecommendation, "title" | "year" | "type">;
type Event =
  | { kind: "pick"; pick: PickPreview }
  | { kind: "result"; result: Result }
  | { kind: "error" };

const failure = "Could not finish your recommendations. Please try again.";

// Send only verified titles while enrichment runs. The final result is authoritative
// for order, filtering, saving and caching. Old clients can still request JSON.
export function recommendationResponse<T extends EnrichedRecommendation>(
  request: Request,
  jobs: Promise<T>[],
  include: (item: T) => boolean,
  finish: (items: T[]) => Result,
) {
  const streaming = request.headers.get("accept") === STREAM_TYPE;
  const headers = { "Cache-Control": "private, no-store, no-transform" };
  if (!streaming) {
    return Promise.all(jobs).then((items) => Response.json(finish(items), { headers }));
  }

  let cancelled = false;
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    cancel() { cancelled = true; },
    async start(controller) {
      const send = (event: Event) => {
        if (!cancelled) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      const seen = new Set<string>();
      try {
        const items = await Promise.all(jobs.map(async (job) => {
          const item = await job;
          if (seen.size < 3 && item.externalId && !seen.has(item.externalId) && include(item)) {
            seen.add(item.externalId);
            const { title, year, type } = item;
            send({ kind: "pick", pick: { title, year, type } });
          }
          return item;
        }));
        if (!cancelled) send({ kind: "result", result: finish(items) });
      } catch {
        console.error("[recommend] enrichment stream failed");
        send({ kind: "error" });
      } finally {
        if (!cancelled) controller.close();
      }
    },
  });
  return new Response(body, { headers: { ...headers, "Content-Type": STREAM_TYPE } });
}

export async function readRecommendations(
  response: Response,
  onPick: (pick: PickPreview) => void,
): Promise<Result> {
  if (!response.headers.get("content-type")?.startsWith(STREAM_TYPE)) return response.json();
  if (!response.body) throw new Error(failure);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error(failure);
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as Event;
        if (event.kind === "result") return event.result;
        if (event.kind === "pick") onPick(event.pick);
        else throw new Error(failure);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
