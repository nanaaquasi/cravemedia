"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  ContentType,
  RefineAnswer,
  RefineQuestion,
  RefineResponse,
} from "@/lib/types";

export type RefineStep = "idle" | "loading" | "questions" | "complete";

function sanitizeQuestions(raw: RefineQuestion[]): RefineQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (q) =>
      q &&
      typeof q.id === "string" &&
      typeof q.text === "string" &&
      Array.isArray(q.options) &&
      q.options.length > 0,
  );
}

export function useIntentRefine() {
  const [step, setStep] = useState<RefineStep>("idle");
  const [questions, setQuestions] = useState<RefineQuestion[]>([]);
  const [answers, setAnswers] = useState<RefineAnswer[]>([]);
  const [refinedQuery, setRefinedQuery] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const request = useCallback(
    async (
      query: string,
      type: ContentType | ContentType[],
      previousAnswers: RefineAnswer[],
      nextRound: number,
    ) => {
      if (active.current) return;
      const controller = new AbortController();
      active.current = controller;
      setStep("loading");
      setError(null);
      setRound(nextRound);
      setAnswers(previousAnswers);
      setRefinedQuery(null);
      try {
        const res = await fetch("/api/refine", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ query, type, previousAnswers }),
        });
        if (!res.ok) throw new Error("Failed to generate follow-up questions");
        const result: RefineResponse = await res.json();
        if (controller.signal.aborted) return;
        if (result.isComplete && result.refinedQuery) {
          setRefinedQuery(result.refinedQuery);
          setStep("complete");
        } else {
          const valid = sanitizeQuestions(result.questions);
          if (!valid.length)
            throw new Error("Received invalid follow-up questions");
          setQuestions(valid);
          setStep("questions");
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Something went wrong");
        setStep("idle");
      } finally {
        if (active.current === controller) active.current = null;
      }
    },
    [],
  );

  const startRefine = useCallback(
    (query: string, type: ContentType | ContentType[]) =>
      request(query, type, [], 1),
    [request],
  );
  const submitAnswers = useCallback(
    (
      query: string,
      type: ContentType | ContentType[],
      newAnswers: RefineAnswer[],
    ) => request(query, type, [...answers, ...newAnswers], round + 1),
    [answers, request, round],
  );
  const retry = (query: string, type: ContentType | ContentType[]) =>
    request(query, type, answers, round);

  const reset = useCallback(() => {
    active.current?.abort();
    active.current = null;

    setStep("idle");
    setQuestions([]);
    setAnswers([]);
    setRefinedQuery(null);
    setError(null);
    setRound(0);
  }, []);

  return {
    step,
    questions,
    answers,
    refinedQuery,
    error,
    round,
    startRefine,
    submitAnswers,
    retry,
    skipRefine: reset,
    reset,
  };
}
