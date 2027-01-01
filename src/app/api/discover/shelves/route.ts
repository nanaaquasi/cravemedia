import { shelves } from "@/app/actions/personalization";
import { madeForYou } from "@/lib/personalization";
export async function GET() {
  if (!madeForYou) return new Response(null, { status: 404 });
  return Response.json(await shelves(), {
    headers: { "Cache-Control": "public, max-age=900, s-maxage=3600" },
  });
}
