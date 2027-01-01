import { notFound } from "next/navigation";
import { challengesEnabled } from "@/lib/challenge";
import ChallengeShelf from "@/components/challenge/ChallengeShelf";
import { Trophy } from "lucide-react";
export const metadata = { title: "Cravelist Challenges" };
export default function Page() {
  if (!challengesEnabled) notFound();
  return (
    <div className="w-full max-w-5xl mx-auto pt-6 pb-28">
      <p className="flex items-center text-purple-300 gap-2 text-xs uppercase font-semibold tracking-[.16em]">
        <Trophy size={17} /> Cravelist challenges
      </p>
      <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-balance">
        How many can you <span className="text-pink-400">check off?</span>
      </h1>
      <p className="mt-3 text-zinc-300 mb-8">
        Pick a list, tap your titles and challenge a friend. No account needed.
      </p>
      <ChallengeShelf />
      <p className="text-zinc-400 text-sm">
        Make your own challenge by opening a public Cravelist and choosing “Play
        challenge”.
      </p>
    </div>
  );
}
