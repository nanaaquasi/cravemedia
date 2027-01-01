import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { publicChallenge } from "@/lib/public-challenge";
import { publicScore } from "@/lib/challenge";
import Player from "@/components/challenge/Player";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ collectionId: string }>;
  searchParams: Promise<{ beat?: string; of?: string }>;
};
async function load({ params, searchParams }: Props) {
  const list = await publicChallenge((await params).collectionId);
  const q = await searchParams;
  if (!list) return null;
  return {
    list,
    beat: publicScore(q.beat ?? null, q.of ?? null, list.items.length),
  };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const result = await load(props);
  if (!result)
    return { title: "Challenge unavailable", robots: { index: false } };
  const { list, beat } = result;
  const title =
    (beat === null ? "Play" : `Can you beat ${beat}/${list.items.length}?`) +
    " · " +
    list.name;
  const description =
    "A Cravelist challenge by @" +
    list.creator +
    ". Tap the titles you know and share your score.";
  const images = [
    "/api/og?" +
      new URLSearchParams({
        title: list.name,
        type: "Challenge",
        posters: list.items
          .map((i) => i.poster)
          .filter(Boolean)
          .slice(0, 3)
          .join(","),
      }),
  ];
  return {
    title,
    description,
    openGraph: { title, description, images },
    twitter: { title, description, images, card: "summary_large_image" },
  };
}
export default async function Page(props: Props) {
  const result = await load(props);
  if (!result) notFound();
  return <Player key={result.list.id} {...result} />;
}
