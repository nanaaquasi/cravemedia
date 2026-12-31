import { notFound } from "next/navigation";
import { enabled } from "@/lib/tracking";
import Library from "./Library";
export const metadata = { title: "Library · Craveo", robots: { index: false } };
export default function Page() {
  if (!enabled) notFound();
  return <Library />;
}
