"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { track } from "@vercel/analytics";
import {
  ContentType,
  EnrichedRecommendation,
  ReferenceTitle,
} from "@/lib/types";
import { useIntentRefine } from "@/hooks/useIntentRefine";
import { madeForYou } from "@/lib/personalization";
import SearchForm, { SearchMode } from "@/components/SearchForm";
import { askEdit } from "@/lib/theme";
import "./ask-edit.css";
import { Play } from "lucide-react";
import { ENABLED_MEDIA_TYPES } from "@/config/media-types";
import { ensureQueryReflectsTypes } from "@/lib/query-utils";
import { storeReferenceTitles } from "@/lib/reference-titles-storage";
import { PLACEHOLDER_PROMPTS, HERO_LABEL } from "@/config/home-page";

const SimilarToModal = dynamic(() => import("@/components/SimilarToModal"));
const HowItWorksModal = dynamic(() => import("@/components/HowItWorksModal"));
const IntentRefineStep = dynamic(
  () => import("@/components/IntentRefineStep"),
  {
    loading: () => (
      <div
        role="status"
        className="fixed inset-0 z-50 grid place-items-center bg-black/70"
      >
        Loading questions…
      </div>
    ),
  },
);

function inferContentTypesFromQuery(
  query: string,
): ContentType | ContentType[] {
  const q = query.toLowerCase();
  const matched: ContentType[] = [];

  if (/\b(movie|movies|film|films)\b/.test(q)) matched.push("movie");
  if (/\b(tv|television|show|shows|series)\b/.test(q)) matched.push("tv");
  if (/\b(book|books|read|reading)\b/.test(q)) matched.push("book");
  if (/\b(anime|manga)\b/.test(q)) matched.push("anime");

  const filtered = matched.filter((t) =>
    ENABLED_MEDIA_TYPES.includes(t as "movie" | "tv" | "book" | "anime"),
  );

  if (filtered.length === 0) return "all";
  if (filtered.length === 1) return filtered[0];
  return filtered;
}

export default function AskContent() {
  const query = useSearchParams().get("q") ?? "";
  return <AskFlow key={query} initialQuery={query} />;
}

function AskFlow({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [contentType, setContentType] = useState<ContentType | ContentType[]>(
    () => inferContentTypesFromQuery(initialQuery),
  );
  const [pendingQuery, setPendingQuery] = useState(initialQuery);
  const [pendingMode, setPendingMode] = useState<SearchMode>("list");
  const [pendingReferenceTitles, setPendingReferenceTitles] = useState<
    ReferenceTitle[]
  >([]);
  const [showTypeSelect, setShowTypeSelect] = useState(Boolean(initialQuery));
  const [showModeSelect, setShowModeSelect] = useState(false);
  const similarTrigger = useRef<HTMLButtonElement>(null);
  const [isSimilarToModalOpen, setIsSimilarToModalOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const refine = useIntentRefine();
  const [isNavigating, setIsNavigating] = useState(false);
  const navigating = useRef(false);

  useEffect(() => {
    if (initialQuery) track("Search");
  }, [initialQuery]);

  useEffect(() => {
    if (showTypeSelect || refine.step === "loading") router.prefetch("/search");
  }, [router, showTypeSelect, refine.step]);

  const handleSubmit = useCallback((query: string) => {
    track("Search");
    setPendingQuery(query);
    setPendingReferenceTitles([]);
    const inferred = inferContentTypesFromQuery(query);
    setContentType(inferred);
    setShowTypeSelect(true);
  }, []);

  useEffect(() => {
    if (refine.step === "complete" && !navigating.current) {
      navigating.current = true;
      let query = refine.refinedQuery || pendingQuery;
      query = ensureQueryReflectsTypes(query, contentType);

      if (pendingReferenceTitles.length > 0) {
        storeReferenceTitles(query, contentType, pendingReferenceTitles);
      }

      const typeStr = Array.isArray(contentType)
        ? contentType.join(",")
        : contentType;
      const params = new URLSearchParams({ q: query, type: typeStr });
      if (pendingMode === "journey") params.set("mode", "journey");
      router.push(`/search?${params.toString()}`);
    }
  }, [
    refine.step,
    refine.refinedQuery,
    pendingQuery,
    contentType,
    pendingMode,
    pendingReferenceTitles,
    router,
  ]);

  const handleTypeSelected = useCallback(
    (type: ContentType | ContentType[]) => {
      if (askEdit && type.toString() !== contentType.toString()) refine.reset();
      setContentType(type);
      setShowTypeSelect(false);
      setShowModeSelect(true);
    },
    [contentType, refine],
  );

  const handleModeSelected = useCallback(
    (mode: SearchMode) => {
      track("Mode Selected", { mode });
      setPendingMode(mode);
      setShowModeSelect(false);
      if (!askEdit || refine.step !== "questions")
        refine.startRefine(pendingQuery, contentType);
    },
    [refine, pendingQuery, contentType],
  );

  const handleSimilarToFind = useCallback(
    (params: {
      items: EnrichedRecommendation[];
      mood?: string;
      mode: SearchMode;
      type: ContentType;
      synthesizedQuery: string;
      referenceTitles: ReferenceTitle[];
    }) => {
      setPendingQuery(params.synthesizedQuery);
      setContentType(params.type);
      setPendingMode(params.mode);
      setPendingReferenceTitles(params.referenceTitles);
      setShowTypeSelect(false);
      setShowModeSelect(false);
      setIsSimilarToModalOpen(false);
      refine.startRefine(params.synthesizedQuery, params.type);
    },
    [refine],
  );

  const handleBackToTypeSelect = useCallback((mode: SearchMode) => {
    setPendingMode(mode);
    setShowModeSelect(false);
    setShowTypeSelect(true);
  }, []);

  const handleBackToModeSelect = useCallback(() => {
    if (!askEdit) refine.reset();
    setShowModeSelect(true);
  }, [refine]);

  const handleCancelRefine = useCallback(() => {
    refine.reset();
    setPendingQuery("");
    setPendingReferenceTitles([]);
    setShowTypeSelect(false);
    setShowModeSelect(false);
    setIsNavigating(false);
    navigating.current = false;
    router.replace(askEdit ? "/?ask=1" : "/", { scroll: false });
  }, [refine, router]);

  const handleSkipRefine = useCallback(async () => {
    track("Intent Refine Skipped");
    navigating.current = true;
    refine.skipRefine();
    setShowModeSelect(false);
    setIsNavigating(true);

    const query = ensureQueryReflectsTypes(pendingQuery, contentType);

    if (pendingReferenceTitles.length > 0) {
      storeReferenceTitles(query, contentType, pendingReferenceTitles);
    }

    const typeStr = Array.isArray(contentType)
      ? contentType.join(",")
      : contentType;
    const params = new URLSearchParams({ q: query, type: typeStr });
    if (pendingMode === "journey") params.set("mode", "journey");
    router.push(`/search?${params.toString()}`);
  }, [
    refine,
    pendingQuery,
    contentType,
    pendingMode,
    pendingReferenceTitles,
    router,
  ]);

  const retry = askEdit && !!refine.error && refine.step === "idle";
  const isRefining =
    retry ||
    showTypeSelect ||
    showModeSelect ||
    refine.step !== "idle" ||
    isNavigating;

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el || !isRefining) return;
    const trigger = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [isRefining]);

  const step =
    isRefining &&
    (retry ? (
      <div className="refine-failure">
        <h2 role="alert">We couldn’t load the next question.</h2>
        <p>Your choices are still here.</p>
        <button
          className="primary-action"
          onClick={() => refine.retry(pendingQuery, contentType)}
        >
          Try again
        </button>
        <button onClick={handleSkipRefine}>Skip to picks</button>
        <button onClick={handleCancelRefine}>Cancel</button>
      </div>
    ) : (
      <IntentRefineStep
        key={askEdit ? contentType.toString() : "refine"}
        questions={refine.questions}
        round={refine.round}
        isLoading={
          refine.step === "loading" ||
          refine.step === "complete" ||
          isNavigating
        }
        onSubmitAnswers={(answers) => {
          track("Intent Refine Completed", {
            questionCount: answers.length,
          });
          refine.submitAnswers(pendingQuery, contentType, answers);
        }}
        onSkip={handleSkipRefine}
        onCancel={handleCancelRefine}
        onBackToTypeSelect={handleBackToTypeSelect}
        onBackToModeSelect={handleBackToModeSelect}
        onModeSelected={handleModeSelected}
        onTypeSelected={handleTypeSelected}
        showTypeSelect={showTypeSelect}
        showModeSelect={showModeSelect}
        initialTypeSelection={contentType}
        initialQuery={pendingQuery}
        selectedType={contentType}
        selectedMode={pendingMode}
        previousAnswers={refine.answers}
      />
    ));
  return (
    <main
      className={
        askEdit
          ? "ask-edit flex-1 flex flex-col relative"
          : "flex-1 flex flex-col relative"
      }
    >
      {askEdit
        ? isRefining && (
            <dialog
              ref={dialog}
              className="refine-dialog"
              aria-label="Refine your craving"
              onCancel={(e) => {
                e.preventDefault();
                handleCancelRefine();
              }}
            >
              {step}
            </dialog>
          )
        : step}

      <div className="ask-hero flex flex-col justify-center relative min-h-[calc(100dvh-8rem)] shrink-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 motion-reduce:hidden"
          style={{
            background: [
              "radial-gradient(ellipse 110px 160px at 18% 32%, #ec489913, transparent)",
              "radial-gradient(ellipse 110px 160px at 37% 58%, #fbbf2410, transparent)",
              "radial-gradient(ellipse 110px 160px at 55% 83%, #60a5fa14, transparent)",
              "radial-gradient(ellipse 110px 160px at 73% 32%, #fb718514, transparent)",
              "radial-gradient(ellipse 110px 160px at 90% 58%, #c084fc12, transparent)",
            ].join(","),
          }}
        />
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex flex-col items-center text-center w-full max-w-3xl mx-auto px-1 md:px-6 lg:px-8 xl:px-10 mb-2 mt-10">
            <div className="year-greeting">
              <span aria-hidden>✦</span> Hello 2027 <span aria-hidden>✦</span>
            </div>
            {askEdit ? (
              <>
                <h1>What are you craving?</h1>
                <p>
                  Movies, TV shows, anime or books. Describe the mood and skip
                  the endless scroll.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  <span className="text-white">Ask Craveo</span>
                  <br />
                  <span className="bg-linear-to-r from-purple-400 via-pink-400 to-blue-400 bg-clip-text text-transparent bg-size-[200%_auto] animate-[gradientShift_6s_ease_infinite]">
                    what to watch or read next
                  </span>
                </h1>
                <p className="text-(--text-secondary) text-base md:text-md leading-relaxed px-6 md:px-3 mb-6">
                  Describe what you&apos;re in the mood for — in plain English.
                </p>
                <button
                  type="button"
                  onClick={() => setIsHowItWorksOpen(true)}
                  className="about-action relative flex items-center gap-2 px-6 py-3 mt-4 rounded-full hover:scale-[1.02] transition-transform duration-300 cursor-pointer group shadow-[0_0_10px_rgba(236,72,153,0.15)] overflow-hidden outline-none"
                >
                  {/* Spinning Beam */}
                  <span className="absolute w-[200%] h-[200%] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-[spin_2s_linear_infinite] bg-[conic-gradient(from_90deg_at_50%_50%,transparent_0%,transparent_75%,#d8b4fe_90%,#ec4899_100%)] opacity-80 group-hover:opacity-100 transition-opacity" />

                  {/* Inner Button Cover */}
                  <span className="absolute inset-px rounded-full bg-black/90 group-hover:bg-black transition-colors z-0" />

                  {/* Content */}
                  <span className="relative z-10 flex items-center gap-2.5 text-white/90 group-hover:text-white transition-colors">
                    <Play
                      size={16}
                      className="fill-white/80 group-hover:fill-white text-transparent transition-all"
                    />
                    <span className="text-sm font-semibold tracking-wide">
                      What is Craveo?
                    </span>
                  </span>
                </button>
              </>
            )}
          </div>

          <SearchForm
            onExplain={askEdit ? () => setIsHowItWorksOpen(true) : undefined}
            onSubmit={handleSubmit}
            isLoading={false}
            placeholderPrompts={
              madeForYou
                ? [
                    "A cozy mystery I can finish tonight",
                    "A show like The Bear, with less stress",
                    "Sci-fi movies under 90 minutes",
                    "A short book to end my reading slump",
                    "Anime with found family and big adventures",
                    "A date-night comedy we haven't seen",
                  ]
                : PLACEHOLDER_PROMPTS
            }
            labelText={HERO_LABEL}
            onSimilarToClick={(event) => {
              similarTrigger.current = event.currentTarget;
              setIsSimilarToModalOpen(true);
            }}
          />
        </div>
      </div>

      {isSimilarToModalOpen && (
        <SimilarToModal
          isOpen
          onClose={() => {
            setIsSimilarToModalOpen(false);
            requestAnimationFrame(() =>
              similarTrigger.current?.focus({ preventScroll: true }),
            );
          }}
          onFindSimilar={handleSimilarToFind}
        />
      )}
      {isHowItWorksOpen && (
        <HowItWorksModal isOpen onClose={() => setIsHowItWorksOpen(false)} />
      )}
    </main>
  );
}
