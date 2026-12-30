// No search text, user IDs, model prompts or request headers in telemetry.
export function aiMetrics(route: "refine" | "recommend") {
  const started = performance.now();
  let phase = started;
  const durations: Record<string, number> = {};
  return {
    mark(name: "setup" | "ai" | "enrichment") {
      const now = performance.now();
      durations[name] = Math.round(now - phase);
      phase = now;
    },
    log(cache: "hit" | "miss" | "bypass" | "error" | "limited") {
      console.info(JSON.stringify({
        event: "craveo.ai", route, cache, durationsMs: durations,
        totalMs: Math.round(performance.now() - started),
      }));
    },
  };
}
