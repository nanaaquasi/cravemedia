"use server";
import {
  madeForYou,
  blank,
  type PickTitle,
  type Shelves,
} from "@/lib/personalization";
import { day, preview } from "@/lib/tracking";
import { getSessionUser } from "@/lib/auth/get-session-user";
import { catalog } from "@/lib/challenge-catalog";
import { getAnimeDetails } from "@/lib/anilist";
import { getBookDetails, searchBooksForList } from "@/lib/books";
import { getPosterUrl } from "@/lib/tmdb";
import { unstable_cache } from "next/cache";
type Result = {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  adult?: boolean;
};
async function titles(
  type: "movie" | "tv",
  path: string,
  params: Record<string, string> = {},
): Promise<PickTitle[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return [];
  try {
    const query = new URLSearchParams({
      api_key: key,
      include_adult: "false",
      ...params,
    });
    const response = await fetch(
      "https://api.themoviedb.org/3/" + path + "?" + query,
      { signal: AbortSignal.timeout(3400), next: { revalidate: 21600 } },
    );
    if (!response.ok) return [];
    const { results } = (await response.json()) as { results: Result[] };
    return results
      .filter((i) => !i.adult && i.poster_path && (i.title || i.name))
      .map((i) => ({
        type,
        externalId: String(i.id),
        title: i.title || i.name!,
        posterUrl: getPosterUrl(i.poster_path),
        release: i.release_date || i.first_air_date,
      }));
  } catch {
    return [];
  }
}
export async function shelves(): Promise<Shelves> {
  if (!madeForYou) return blank;
  const now = new Date();
  const range = (field: string) => ({
    [field + ".gte"]: day(0, now),
    [field + ".lte"]: day(75, now),
    sort_by: "popularity.desc",
  });
  const [movies, shows, gems, popular] = await Promise.all([
    titles("movie", "discover/movie", range("primary_release_date")),
    titles("tv", "discover/tv", range("first_air_date")),
    titles("movie", "discover/movie", {
      "vote_count.gte": "120",
      "vote_count.lte": "1000",
      "vote_average.gte": "7.3",
      "primary_release_date.lte": day(-365, now),
      sort_by: "vote_average.desc",
      with_original_language: "en",
    }),
    titles("movie", "trending/movie/week"),
  ]);
  const curated = catalog.flatMap((c) =>
    c.items.map((i) => ({
      type: i.type,
      title: i.title,
      externalId: i.id,
      posterUrl: i.poster,
    })),
  );
  return {
    gems,
    upcoming: [...movies, ...shows],
    books: curated.filter((i) => i.type === "book"),
    popular: [...popular, ...curated.filter((i) => i.type !== "book")],
  };
}
// Only public provider responses are cached. The diary and the final ranking stay in the browser.
const lookup = unstable_cache(
  async (type: string, id: string): Promise<PickTitle[]> => {
    if (type === "movie" || type === "tv")
      return titles(type, type + "/" + id + "/recommendations");
    if (type === "anime") {
      const data = await getAnimeDetails(Number(id));
      return (data?.recommendations ?? []).map((i) => ({
        type: "anime",
        externalId: String(i.id),
        title: i.title,
        posterUrl: i.posterUrl,
      }));
    }
    const author = (await getBookDetails(id))?.authors[0];
    if (!author) return [];
    const results = await searchBooksForList('author:"' + author + '"');
    return results
      .filter((i: { externalId: string }) => i.externalId)
      .map((i: PickTitle) => ({
        type: "book",
        externalId: i.externalId,
        title: i.title,
        posterUrl: i.posterUrl,
      }));
  },
  ["made-for-you-related-v1"],
  { revalidate: 86400 },
);
export async function relatedTitles(
  type: string,
  id: string,
): Promise<PickTitle[]> {
  if (
    !madeForYou ||
    !["movie", "tv", "book", "anime"].includes(type) ||
    typeof id !== "string" ||
    !(type === "book" ? /^[\w-]{1,80}$/ : /^\d{1,10}$/).test(id)
  )
    return [];
  if (
    !(preview && !process.env.VERCEL && process.env.TRACKING_SANDBOX) &&
    !(await getSessionUser())
  )
    return [];
  return Promise.race([
    lookup(type, id).catch(() => []),
    new Promise<PickTitle[]>((r) => setTimeout(() => r([]), 4800)),
  ]);
}
