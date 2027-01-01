import { Suspense } from "react";
import { madeForYou } from "@/lib/personalization";
import Home from "@/components/home/ForYou";
import AskContent from "@/app/ask/AskContent";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center" />
      }
    >
      {madeForYou ? (
        <Home>
          <AskContent />
        </Home>
      ) : (
        <AskContent />
      )}
    </Suspense>
  );
}
