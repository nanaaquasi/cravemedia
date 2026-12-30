"use client";

import { readRecommendations, STREAM_TYPE, type PickPreview } from "@/lib/recommendation-stream";
import { useSession } from "@/context/SessionContext";
import { useState, useCallback, useRef } from "react";
import {
  ContentType,
  JourneyResponse,
  RecommendationResponse,
  ReferenceTitle,
} from "@/lib/types";
import { useLocalStorage } from "./useLocalStorage";

export type RecommendMode = "list" | "journey";

function getCacheKey(
  query: string,
  type: ContentType | ContentType[],
  mode: RecommendMode,
  referenceTitles?: ReferenceTitle[],
): string {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  const typeStr = Array.isArray(type) ? [...type].sort().join(",") : type;
  // Reference titles change the result, so include their titles in the cache key.
  const refKey =
    referenceTitles && referenceTitles.length > 0
      ? `:refs=${[...referenceTitles]
          .map((r) => r.title.toLowerCase())
          .sort()
          .join("|")}`
      : "";
  return `${mode}:${typeStr}:${q}${refKey}`;
}

const MAX_CACHED_SEARCHES = 20;

/** Module-level cache so results survive navigation (e.g. back from media detail) */
const searchResultsCache = new Map<
  string,
  RecommendationResponse | JourneyResponse
>();
const cacheKeyOrder: string[] = [];

function evictCacheIfNeeded() {
  while (cacheKeyOrder.length >= MAX_CACHED_SEARCHES) {
    const oldest = cacheKeyOrder.shift();
    if (oldest) searchResultsCache.delete(oldest);
  }
}

export function useRecommendations() {
  const { user } = useSession();
  const userId = user?.id;
  const requestId = useRef(0);
  const [previews, setPreviews] = useState<PickPreview[]>([]);
  const [results, setResults] = useState<RecommendationResponse | null>(null);
  const [journeyResults, setJourneyResults] = useState<JourneyResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryHistory, setQueryHistory] = useLocalStorage<string[]>(
    "query-history",
    [],
  );

  const fetchRecommendations = useCallback(
    async (
      query: string,
      type: ContentType | ContentType[],
      mode: RecommendMode = "list",
      options?: {
        excludeTitles?: string[];
        referenceTitles?: ReferenceTitle[];
        signal?: AbortSignal;
      },
    ) => {
      if (!query.trim()) return;

      const excludeTitles = options?.excludeTitles ?? [];
      const referenceTitles = options?.referenceTitles ?? [];
      const signal = options?.signal;
      const id = ++requestId.current;
      const stale = () => signal?.aborted || id !== requestId.current;
      setPreviews([]);
      const cacheKey = JSON.stringify([userId, getCacheKey(query, type, mode, referenceTitles)]);
      const useCache = excludeTitles.length === 0;
      const cached = useCache ? searchResultsCache.get(cacheKey) : undefined;
      if (cached) {
        setIsLoading(false);
        setError(null);
        if (mode === "journey") {
          setJourneyResults(cached as JourneyResponse);
        } else {
          setResults(cached as RecommendationResponse);
        }
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: STREAM_TYPE },
          body: JSON.stringify({
            query,
            type,
            mode,
            excludeTitles,
            ...(referenceTitles.length > 0 ? { referenceTitles } : {}),
          }),
          signal,
        });

        if (stale()) return;

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          throw new Error(errorData?.error || "Failed to get recommendations");
        }

        const data = await readRecommendations(response, (pick) => {
          if (!stale()) setPreviews((prev) => [...prev, pick]);
        });

        if (stale()) return;

        if (!searchResultsCache.has(cacheKey)) {
          evictCacheIfNeeded();
          cacheKeyOrder.push(cacheKey);
        }
        searchResultsCache.set(cacheKey, data);

        setError(null); // Clear any stale error from a prior failed request
        if (mode === "journey") {
          setJourneyResults(data as JourneyResponse);
        } else {
          setResults(data as RecommendationResponse);
        }

        // Save to history (max 20, no duplicates)
        setQueryHistory((prev) => {
          const filtered = prev.filter((q) => q !== query);
          return [query, ...filtered].slice(0, 20);
        });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (stale()) return;
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        if (!stale()) {
          setPreviews([]);
          setIsLoading(false);
        }
      }
    },
    [setQueryHistory, userId],
  );

  const clearResults = useCallback(() => {
    setResults(null);
    setJourneyResults(null);
    setError(null);
    requestId.current++;
    setIsLoading(false);
    setPreviews([]);
    searchResultsCache.clear();
    cacheKeyOrder.length = 0;
  }, []);

  return {
    previews,
    results,
    journeyResults,
    isLoading,
    error,
    queryHistory,
    fetchRecommendations,
    clearResults,
  };
}
