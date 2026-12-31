import { NextResponse } from "next/server";
import {
  searchMovie,
  searchTV,
  getPosterUrl,
  getImdbRatingForTmdbId,
} from "@/lib/tmdb";
import { searchAnime } from "@/lib/anilist";
import { searchBooksForList } from "@/lib/books";
import { EnrichedRecommendation } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const quick = searchParams.get("mode") === "quick";
  const type = searchParams.get("type"); // movie, tv, anime, book, all

  if (!q) {
    return NextResponse.json({ items: [] });
  }

  let results: EnrichedRecommendation[] = [];

  try {
    const typesToSearch =
      type === "all" || !type
        ? ["movie", "tv", "book", "anime"]
        : type.split(",");

    const searchPromises = typesToSearch.map(async (t) => {
      switch (t) {
        case "movie": {
          const movies = await searchMovie(q);
          return Promise.all(
            movies.slice(0, 10).map(async (m) => {
              let rating: number | null = m.vote_average
                ? Math.round(m.vote_average * 10) / 10
                : null;
              const imdbRating = quick
                ? null
                : await getImdbRatingForTmdbId(m.id, "movie");
              if (imdbRating != null) rating = imdbRating;
              return {
                title: m.title,
                creator: "Director/Studio",
                description: m.overview,
                type: "movie",
                year: m.release_date?.substring(0, 4) || "",
                whyThis: "",
                rating,
                posterUrl: getPosterUrl(m.poster_path),
                externalId: m.id.toString(),
              } as unknown as EnrichedRecommendation;
            }),
          );
        }
        case "tv": {
          const shows = await searchTV(q);
          return Promise.all(
            shows.slice(0, 10).map(async (s) => {
              let rating: number | null = s.vote_average
                ? Math.round(s.vote_average * 10) / 10
                : null;
              const imdbRating = quick
                ? null
                : await getImdbRatingForTmdbId(s.id, "tv");
              if (imdbRating != null) rating = imdbRating;
              return {
                title: s.name,
                creator: "Network/Creator",
                description: s.overview,
                type: "tv",
                year: s.first_air_date?.substring(0, 4) || "",
                whyThis: "",
                rating,
                posterUrl: getPosterUrl(s.poster_path),
                externalId: s.id.toString(),
              } as unknown as EnrichedRecommendation;
            }),
          );
        }
        case "anime":
          const animes = await searchAnime(q);
          return animes.slice(0, 10).map(
            (a) =>
              ({
                title: a.title,
                creator: "Anime Studio",
                description: "", // AnimeSearchResult has no description
                type: "anime",
                year: a.year?.toString() || "",
                whyThis: "",
                rating: a.rating
                  ? Math.round((a.rating / 100) * 10) / 10
                  : null,
                posterUrl: a.posterUrl,
                externalId: a.id.toString(),
              }) as unknown as EnrichedRecommendation,
          );
        case "book":
          return await searchBooksForList(q);
        default:
          return [];
      }
    });

    const settled = await Promise.allSettled(
      searchPromises.map(async (promise) =>
        quick
          ? Promise.race([
              promise,
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(Error("Timeout")), 3000),
              ),
            ])
          : promise,
      ),
    );
    const nestedResults = settled.flatMap((r) =>
      r.status === "fulfilled" ? [r.value] : [],
    );
    if (!nestedResults.length) throw Error("Search unavailable");
    results = nestedResults
      .flat()
      .filter((item) => item.externalId != null);

    // Sort by rating to surface better results first
    if (quick) {
      const term = q.trim().toLowerCase();
      const rank = (item: EnrichedRecommendation) => {
        const title = item.title.toLowerCase();
        return title === term
          ? 0
          : title.startsWith(term)
            ? 1
            : title.includes(term)
              ? 2
              : 3;
      };
      results.sort((a, b) => rank(a) - rank(b));
    } else results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } catch (error) {
    console.error("Manual search error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }

  return NextResponse.json({ items: results });
}
