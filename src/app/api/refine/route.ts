import { aiMetrics } from "@/lib/ai-metrics";
import { after, NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateRefineQuestions } from "@/lib/ai";
import { getLightweightUserContext } from "@/lib/user-context";
import { checkRefineRateLimit } from "@/lib/ratelimit";
import { getCachedRefine, setCachedRefine } from "@/lib/refine-cache";
import { ContentType, RefineAnswer } from "@/lib/types";
import { VALID_CONTENT_TYPES } from "@/config/media-types";
import { detectStreamingServiceInQuery } from "@/lib/query-utils";

const MAX_ANSWERS = 10;

export async function POST(request: NextRequest) {
  const metrics = aiMetrics("refine");
  const rateLimitResult = await checkRefineRateLimit(request.headers);
  if (!rateLimitResult.success) {
    metrics.log("limited");
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const {
      query,
      type,
      previousAnswers: rawPreviousAnswers,
    } = body as {
      query: string;
      type: ContentType | ContentType[];
      previousAnswers?: RefineAnswer[];
    };

    const previousAnswers: RefineAnswer[] = Array.isArray(rawPreviousAnswers)
      ? rawPreviousAnswers.slice(0, MAX_ANSWERS)
      : [];

    if (previousAnswers.some((a) =>
      !a || typeof a.questionId !== "string" || a.questionId.length > 200 ||
      typeof a.questionText !== "string" || a.questionText.length > 1000 ||
      !Array.isArray(a.selected) || a.selected.length > 20 ||
      a.selected.some((v) => typeof v !== "string" || v.length > 500)
    )) {
      return NextResponse.json({ error: "Invalid previous answers" }, { status: 400 });
    }

    // Validate input
    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    if (query.length > 500) {
      return NextResponse.json(
        { error: "Query must be 500 characters or less" },
        { status: 400 },
      );
    }

    const types = Array.isArray(type) ? type : [type];
    const allValid = types.length > 0 && types.length <= VALID_CONTENT_TYPES.length && types.every((t) => VALID_CONTENT_TYPES.includes(t));

    if (!allValid) {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 },
      );
    }

    const trimmedQuery = query.trim();

    // Fetch lightweight user context for tailored questions (logged-in only)
    let userContext: Awaited<
      ReturnType<typeof getLightweightUserContext>
    > = null;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userContext = await getLightweightUserContext(user.id);
    }

    const useCache = !userContext;
    const cached = useCache
      ? await getCachedRefine(trimmedQuery, type, previousAnswers)
      : null;
    if (cached) {
      metrics.log("hit");
      return NextResponse.json(cached);
    }

    const streamingServiceInQuery = detectStreamingServiceInQuery(trimmedQuery);

    metrics.mark("setup");
    const result = await generateRefineQuestions(
      trimmedQuery,
      type,
      previousAnswers,
      {
        userContext: userContext
          ? {
              ...userContext,
              streamingServices: null,
              recentlyWatched: [],
              recentlyRated: [],
            }
          : undefined,
        streamingServiceInQuery,
      },
    );

    metrics.mark("ai");
    metrics.log(useCache ? "miss" : "bypass");
    if (useCache) {
      after(() => setCachedRefine(trimmedQuery, type, previousAnswers, result));
    }

    return NextResponse.json(result);
  } catch (error) {
    metrics.log("error");
    console.error("Refine API error:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      { error: "Failed to generate follow-up questions. Please try again." },
      { status: 500 },
    );
  }
}
